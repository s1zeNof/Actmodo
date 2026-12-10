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
  if (!parsed.success)
    return {
      error:
        "Choose a project, enter a title/handle and goal, and agree to share project context with the configured AI provider.",
    };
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
    if (error instanceof AiProviderError && error.code === "rate_limited")
      return {
        error:
          "The AI provider is rate-limited. No automatic retry was made; try a new attempt later.",
      };
    return {
      error:
        "The AI provider did not return a valid draft in time. No automatic retry was made. This attempt counts toward the workspace allowance.",
    };
  }
  revalidatePath(`/app/w/${input.workspaceId}`);
  revalidatePath(`/app/w/${input.workspaceId}/campaigns`);
  redirect(`/app/w/${input.workspaceId}/campaigns/${campaignId}`);
}
