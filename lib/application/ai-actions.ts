"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCampaignProvider } from "../ai/provider";
import { AiProviderError } from "../ai/http-provider";
import { requireWorkspace } from "./data";
import type { ActionState } from "./validation";
const inputSchema = z.object({
  workspaceId: z.uuid(),
  projectId: z.uuid(),
  requestId: z.uuid(),
  title: z.string().trim().min(2).max(120),
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,47}$/),
  goal: z.string().trim().min(5).max(500),
  consent: z.literal(true),
});
export async function generateCampaignDraft(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const parsed = inputSchema.safeParse({
    ...Object.fromEntries(form),
    consent: form.get("consent") === "on",
  });
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    const validationMessages: Record<string, string> = {
      workspaceId:
        "This workspace could not be verified. Refresh the page and try again.",
      projectId: "Choose a project from this workspace.",
      requestId: "Start a new attempt, then try again.",
      title: "Enter a campaign title between 2 and 120 characters.",
      slug: "Use a campaign handle with 2–48 lowercase letters, numbers, or hyphens.",
      goal: "Enter a campaign goal between 5 and 500 characters.",
      consent:
        "Agree to share the selected project context before generating a draft.",
    };
    return {
      error:
        validationMessages[String(field)] ||
        "Some campaign details are invalid. Check the project, title, handle, goal, and consent, then try again.",
    };
  }
  const input = parsed.data;
  const { db, role } = await requireWorkspace(input.workspaceId);
  if (role === "viewer") return { error: "Your role is read-only." };
  let provider;
  try {
    provider = getCampaignProvider();
  } catch {
    return {
      error:
        "AI generation is not enabled. You can still create a campaign from a scenario.",
    };
  }
  const [project, sources] = await Promise.all([
    db
      .from("projects")
      .select("name,description")
      .eq("workspace_id", input.workspaceId)
      .eq("id", input.projectId)
      .maybeSingle(),
    db
      .from("knowledge_sources")
      .select("title,kind,content")
      .eq("workspace_id", input.workspaceId)
      .eq("project_id", input.projectId)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);
  if (project.error || !project.data || sources.error)
    return { error: "Project context could not be loaded. Please retry." };
  const reserved = await db.rpc("begin_campaign_generation", {
    p_workspace_id: input.workspaceId,
    p_project_id: input.projectId,
    p_request_id: input.requestId,
  });
  if (reserved.error) {
    if (reserved.error.message?.includes("allowance"))
      return { error: "This workspace has no AI request allowance remaining." };
    return {
      error:
        "AI generation is not available for this workspace. Check its approved feature, request allowance and migration setup.",
    };
  }
  if (!reserved.data?.started) {
    if (reserved.data?.status === "completed" && reserved.data.campaign_id)
      redirect(
        `/app/w/${input.workspaceId}/campaigns/${reserved.data.campaign_id}`,
      );
    return {
      error:
        "This AI attempt was already started. No second provider request was sent for this attempt. Start a new attempt only when you intend another provider request.",
    };
  }
  let campaignId: string;
  try {
    const draft = await provider.generateDraft(
      {
        projectId: input.projectId,
        goal: input.goal,
        context: [
          `${project.data.name}\n${project.data.description}`,
          ...(sources.data || []).map(
            (source) => `${source.title}\n${source.content}`,
          ),
        ],
      },
      AbortSignal.timeout(30000),
    );
    const result = await db.rpc("complete_campaign_generation", {
      p_request_id: input.requestId,
      p_title: input.title,
      p_slug: input.slug,
      p_goal: input.goal,
      p_summary: draft.description,
      p_tasks: draft.tasks,
    });
    if (result.error || !result.data) {
      await db.rpc("fail_campaign_generation", {
        p_request_id: input.requestId,
      });
      return {
        error:
          "The AI draft save could not be confirmed. Retry this same attempt to recover a saved draft before starting a new attempt; provider usage may already have occurred.",
      };
    }
    campaignId = result.data;
  } catch (error) {
    await db.rpc("fail_campaign_generation", { p_request_id: input.requestId });
    if (error instanceof AiProviderError && error.code === "rate_limited") {
      const wait = error.retryAfterSeconds
        ? error.retryAfterSeconds < 60
          ? ` Wait at least ${error.retryAfterSeconds} seconds before another attempt.`
          : ` Wait about ${Math.ceil(error.retryAfterSeconds / 60)} minutes before another attempt.`
        : " Check the AI service logs before trying again.";
      if (error.rateLimitReason === "provider_capacity")
        return {
          error: `The AI service is temporarily under heavy load or maintenance.${wait} You can also create a campaign from a scenario while free capacity recovers; this attempt uses one workspace unit.`,
        };
      if (error.rateLimitReason === "free_tier")
        return {
          error: `The AI service's free request limit has been reached.${wait} No automatic retry was made; this attempt uses one workspace unit.`,
        };
      return {
        error: `The AI service rejected this request due to a rate limit.${wait} No automatic retry was made; this attempt uses one workspace unit.`,
      };
    }
    if (error instanceof AiProviderError && error.code === "unavailable") {
      if (error.unavailableReason === "auth")
        return {
          error:
            "The AI provider rejected the server credentials. Check the configured API key. No automatic retry was made; this attempt uses one workspace unit.",
        };
      if (error.unavailableReason === "payment")
        return {
          error:
            "The AI provider reported a credit or billing limit on the configured account. No automatic retry or account failover was made; this attempt uses one workspace unit.",
        };
      if (error.unavailableReason === "model_or_params")
        return {
          error:
            "The AI provider rejected the configured model or strict structured-output parameters. Check AI_MODEL and provider compatibility. No automatic retry was made; this attempt uses one workspace unit.",
        };
      if (error.unavailableReason === "upstream")
        return {
          error:
            "The AI provider returned a temporary server error (5xx). Please try again shortly. No automatic retry was made; this attempt uses one workspace unit.",
        };
    }
    if (error instanceof AiProviderError && error.code === "invalid_output") {
      const detail =
        error.invalidDetail === "finish_reason"
          ? "The model stopped early or did not complete the response."
          : error.invalidDetail === "json_parse"
            ? "The model did not return valid JSON."
            : error.invalidDetail === "schema_validation"
              ? "The model response did not match the required campaign draft format."
              : error.invalidDetail === "network"
                ? "The connection to the AI provider was interrupted."
                : "The provider returned an invalid draft.";
      return {
        error: `${detail} No automatic retry was made. This attempt counts toward the workspace allowance.`,
      };
    }
    if (error instanceof AiProviderError && error.code === "timeout") {
      return {
        error:
          "The AI provider timed out before returning a draft. No automatic retry was made. This attempt counts toward the workspace allowance.",
      };
    }
    return {
      error:
        "The AI provider did not return a valid draft in time. No automatic retry was made. This attempt counts toward the workspace allowance.",
    };
  }
  revalidatePath(`/app/w/${input.workspaceId}`);
  revalidatePath(`/app/w/${input.workspaceId}/campaigns`);
  redirect(`/app/w/${input.workspaceId}/campaigns/${campaignId}`);
}
