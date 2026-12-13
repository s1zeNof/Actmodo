"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabasePublic, supabaseServer } from "../supabase/server";
import { SITE_URL } from "../site";
import { buildTemplateDraft } from "./campaign-templates";
import { updateWorkspaceLogo } from "./branding-actions";
import { normalizeLogo } from "./logo-image";
import { applicationConfig, authOrigin } from "./config";
import { requireUser, requireWorkspace } from "./data";
import { socialProvider, validAuthorizationUrl } from "./auth-flow";
import {
  onboardingSchema,
  projectSchema,
  sourceSchema,
  invitationSchema,
  createCampaignSchema,
  updateCampaignSchema,
  campaignStatusSchema,
  publicSubmissionSchema,
  type ActionState,
} from "./validation";

function failure(error: { code?: string; message?: string }): ActionState {
  if (error.code === "23505")
    return {
      error:
        "That name or invitation is already in use. Choose another or review the existing invitation.",
    };
  if (error.code === "42501")
    return { error: "You do not have permission to make this change." };
  if (error.message?.includes("limit reached"))
    return {
      error:
        "Your Early Access limit has been reached. Contact hello@actmodo.xyz.",
    };
  return {
    error:
      "The change could not be saved. Please try again. If it continues, contact hello@actmodo.xyz.",
  };
}
export async function requestSignIn(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const config = applicationConfig();
  if (!config.enabled || !config.configured)
    return { error: "Early Access sign-in is not available yet." };
  const email = z
    .email()
    .max(254)
    .safeParse(
      String(form.get("email") || "")
        .trim()
        .toLowerCase(),
    );
  if (!email.success) return { error: "Enter a valid email address." };
  try {
    const db = await supabaseServer();
    const origin = authOrigin(
      SITE_URL,
      process.env.APP_AUTH_ORIGIN,
      Boolean(process.env.VERCEL),
    );
    const result = await db.auth.signInWithOtp({
      email: email.data,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${origin}/auth/callback`,
      },
    });
    if (
      result.error &&
      !["user_not_found", "signup_disabled"].includes(result.error.code || "")
    )
      return {
        error:
          "Sign-in is unavailable or temporarily limited. Please wait a minute and try again.",
      };
    return {
      success:
        "If this address has an existing invited account, a sign-in link will arrive shortly. Open it in this browser.",
    };
  } catch {
    return { error: "Sign-in could not be reached. Please try again shortly." };
  }
}
export async function signOut() {
  if (applicationConfig().configured) {
    const db = await supabaseServer();
    await db.auth.signOut();
  }
  redirect("/app/login");
}
export async function requestOAuthSignIn(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const config = applicationConfig();
  if (!config.enabled || !config.configured)
    return { error: "Early Access sign-in is not available yet." };
  const provider = socialProvider(form.get("provider"));
  if (!provider) return { error: "Choose Google or Discord to continue." };
  let destination: string;
  try {
    const db = await supabaseServer();
    const origin = authOrigin(
      SITE_URL,
      process.env.APP_AUTH_ORIGIN,
      Boolean(process.env.VERCEL),
    );
    const { data, error } = await db.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${origin}/auth/callback`,
        scopes:
          provider === "discord" ? "identify email" : "openid email profile",
        skipBrowserRedirect: true,
      },
    });
    if (
      error ||
      !data.url ||
      !validAuthorizationUrl(data.url, process.env.SUPABASE_URL!)
    )
      return {
        error:
          "This sign-in method is unavailable. Please try again or use an email link.",
      };
    destination = data.url;
  } catch {
    return {
      error:
        "Sign-in could not be started. Please try again or use an email link.",
    };
  }
  // Keep redirect outside the catch: Next.js implements it by throwing a control signal.
  redirect(destination);
}
export async function createWorkspace(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { db } = await requireUser();
  const input = onboardingSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };
  const i = input.data;
  const logo = form.get("logo");
  if (logo instanceof File && logo.size) {
    try {
      await normalizeLogo(logo);
    } catch {
      return { error: "Choose a valid PNG, JPEG or WebP smaller than 2 MB." };
    }
  }
  const { data, error } = await db.rpc("create_workspace", {
    p_name: i.workspaceName,
    p_slug: i.workspaceSlug,
    p_project_name: i.projectName,
    p_display_name: i.displayName,
  });
  if (error || !data) return failure(error || {});
  revalidatePath("/app");
  if (logo instanceof File && logo.size) {
    const upload = new FormData();
    upload.set("workspaceId", data);
    upload.set("logo", logo);
    const result = await updateWorkspaceLogo({}, upload);
    if (result.error) redirect(`/app/w/${data}/settings?logo=retry`);
  }
  redirect(`/app/w/${data}`);
}
export async function createProject(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const input = projectSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };
  const i = input.data;
  const { db, role } = await requireWorkspace(i.workspaceId);
  if (role === "viewer") return { error: "Your role is read-only." };
  const { data, error } = await db.rpc("create_project", {
    p_workspace_id: i.workspaceId,
    p_name: i.name,
    p_slug: i.slug,
    p_description: i.description,
  });
  if (error || !data) return failure(error || {});
  revalidatePath(`/app/w/${i.workspaceId}`);
  redirect(`/app/w/${i.workspaceId}/projects/${data}`);
}
export async function addKnowledge(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const input = sourceSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };
  const i = input.data;
  const { db, role } = await requireWorkspace(i.workspaceId);
  if (role === "viewer") return { error: "Your role is read-only." };
  const { error } = await db.rpc("add_knowledge", {
    p_workspace_id: i.workspaceId,
    p_project_id: i.projectId,
    p_title: i.title,
    p_kind: i.kind,
    p_content: i.content,
  });
  if (error) return failure(error);
  revalidatePath(`/app/w/${i.workspaceId}`);
  return { success: "Project context saved. AI indexing is not enabled yet." };
}
export async function renameWorkspace(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const id = z.uuid().safeParse(form.get("workspaceId"));
  const name = z.string().trim().min(2).max(80).safeParse(form.get("name"));
  if (!id.success || !name.success)
    return { error: "Enter a workspace name between 2 and 80 characters." };
  const { db, role } = await requireWorkspace(id.data);
  if (!["owner", "admin"].includes(role))
    return { error: "Only owners and admins can rename the workspace." };
  const { error } = await db.rpc("rename_workspace", {
    p_workspace_id: id.data,
    p_name: name.data,
  });
  if (error) return failure(error);
  revalidatePath(`/app/w/${id.data}`);
  return { success: "Workspace name updated." };
}
export async function inviteMember(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const input = invitationSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };
  const i = input.data;
  const { db, role } = await requireWorkspace(i.workspaceId);
  if (!["owner", "admin"].includes(role))
    return { error: "Only owners and admins can invite members." };
  const { error } = await db.rpc("invite_member", {
    p_workspace_id: i.workspaceId,
    p_email: i.email,
    p_role: i.role,
  });
  if (error) return failure(error);
  revalidatePath(`/app/w/${i.workspaceId}/team`);
  return {
    success:
      "Invitation saved for 7 days. No email was sent. The approved user can accept it from their invitations page.",
  };
}
export async function acceptInvitation(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { db } = await requireUser();
  const id = z.uuid().safeParse(form.get("invitationId"));
  if (!id.success) return { error: "Invalid invitation." };
  const { data, error } = await db.rpc("accept_invitation", {
    p_invitation_id: id.data,
  });
  if (error || !data) return failure(error || {});
  revalidatePath("/app");
  redirect(`/app/w/${data}`);
}
export async function createCampaign(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const input = createCampaignSchema.safeParse({
    workspaceId: form.get("workspaceId"),
    projectId: form.get("projectId"),
    title: form.get("title"),
    slug: form.get("slug"),
    goal: String(form.get("goal") || ""),
    summary: String(form.get("summary") || ""),
    draftSource: form.get("templateId") === "blank" ? "manual" : "template",
    templateId: form.get("templateId"),
  });
  if (!input.success) return { error: input.error.issues[0].message };
  const i = input.data;
  const { db, role } = await requireWorkspace(i.workspaceId);
  if (role === "viewer") return { error: "Your role is read-only." };

  let title = i.title;
  let summary = i.summary;
  let tasks: {
    kind:
      | "learn"
      | "test"
      | "action"
      | "feedback"
      | "quiz"
      | "poll"
      | "rating"
      | "proof"
      | "bug_report";
    title: string;
    instruction: string;
    required: boolean;
    config?: Record<string, unknown>;
  }[] = [];

  if (i.draftSource === "template") {
    const [projectRes, sourcesRes] = await Promise.all([
      db
        .from("projects")
        .select("name,description")
        .eq("workspace_id", i.workspaceId)
        .eq("id", i.projectId)
        .maybeSingle(),
      db
        .from("knowledge_sources")
        .select("title")
        .eq("workspace_id", i.workspaceId)
        .eq("project_id", i.projectId)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);
    if (sourcesRes.error)
      return {
        error: "Project context is temporarily unavailable. Please retry.",
      };
    if (projectRes.error || !projectRes.data)
      return { error: "Select a valid project in this workspace." };
    const draft = buildTemplateDraft(i.templateId, {
      projectName: projectRes.data.name,
      description: projectRes.data.description,
      goal: i.goal || i.title,
      sourceTitles: (sourcesRes.data || []).map((s) => s.title),
    });
    title = i.title || draft.title;
    summary = i.summary || draft.description;
    tasks = draft.tasks;
  }

  const { data, error } = await db.rpc("create_campaign", {
    p_workspace_id: i.workspaceId,
    p_project_id: i.projectId,
    p_title: title,
    p_slug: i.slug,
    p_goal: i.goal,
    p_summary: summary,
    p_draft_source: i.draftSource,
    p_tasks: tasks,
  });
  if (error || !data) return failure(error || {});
  revalidatePath(`/app/w/${i.workspaceId}`);
  revalidatePath(`/app/w/${i.workspaceId}/campaigns`);
  redirect(`/app/w/${i.workspaceId}/campaigns/${data}`);
}
export async function updateCampaign(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  let parsedTasks: unknown = [];
  try {
    parsedTasks = JSON.parse(String(form.get("tasks") || "[]"));
  } catch {
    return { error: "Invalid campaign tasks format." };
  }
  const input = updateCampaignSchema.safeParse({
    workspaceId: form.get("workspaceId"),
    campaignId: form.get("campaignId"),
    title: form.get("title"),
    slug: form.get("slug"),
    goal: String(form.get("goal") || ""),
    summary: String(form.get("summary") || ""),
    tasks: parsedTasks,
  });
  if (!input.success) return { error: input.error.issues[0].message };
  const i = input.data;
  const { db, role, workspace } = await requireWorkspace(i.workspaceId);
  if (role === "viewer") return { error: "Your role is read-only." };
  const schema = await db
    .from("campaigns")
    .select("published_revision")
    .eq("workspace_id", i.workspaceId)
    .eq("id", i.campaignId)
    .maybeSingle();
  if (schema.error)
    return {
      error:
        "Campaign Studio setup is required. Apply the follow-up Supabase migrations before saving edits.",
    };
  const { error } = await db.rpc("update_campaign", {
    p_workspace_id: i.workspaceId,
    p_campaign_id: i.campaignId,
    p_title: i.title,
    p_slug: i.slug,
    p_goal: i.goal,
    p_summary: i.summary,
    p_tasks: i.tasks,
  });
  if (error) {
    if (error.message?.includes("at least one task"))
      return { error: "Published campaigns require at least one task." };
    return failure(error);
  }
  revalidatePath(`/app/w/${i.workspaceId}/campaigns`);
  revalidatePath(`/app/w/${i.workspaceId}/campaigns/${i.campaignId}`);
  revalidatePath(`/p/${workspace.slug}/${i.slug}`);
  return { success: "Campaign changes saved." };
}
export async function setCampaignStatus(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const input = campaignStatusSchema.safeParse({
    workspaceId: form.get("workspaceId"),
    campaignId: form.get("campaignId"),
    status: form.get("status"),
  });
  if (!input.success) return { error: input.error.issues[0].message };
  const i = input.data;
  const { db, role, workspace } = await requireWorkspace(i.workspaceId);
  if (role === "viewer") return { error: "Your role is read-only." };
  if (i.status === "published") {
    const schema = await db
      .from("campaigns")
      .select("published_revision")
      .eq("workspace_id", i.workspaceId)
      .eq("id", i.campaignId)
      .maybeSingle();
    if (schema.error)
      return {
        error:
          "Campaign Studio setup is required. Apply the follow-up Supabase migrations before publishing.",
      };
  }
  const { error } = await db.rpc("set_campaign_status", {
    p_workspace_id: i.workspaceId,
    p_campaign_id: i.campaignId,
    p_status: i.status,
  });
  if (error) {
    if (error.message?.includes("at least one task"))
      return { error: "Add at least one task before publishing." };
    if (error.message?.includes("Complete all task"))
      return {
        error:
          "Complete every saved task title and instruction before publishing.",
      };
    if (error.message?.includes("window already ended"))
      return {
        error:
          "The campaign deadline has passed. Update its schedule before publishing.",
      };
    return failure(error);
  }
  revalidatePath(`/app/w/${i.workspaceId}`);
  revalidatePath(`/app/w/${i.workspaceId}/campaigns`);
  revalidatePath(`/app/w/${i.workspaceId}/campaigns/${i.campaignId}`);
  revalidatePath(`/p/${workspace.slug}`);
  return {
    success:
      i.status === "published"
        ? "Saved version published. Public availability follows the campaign schedule and intake settings."
        : i.status === "archived"
          ? "Campaign archived and removed from public access."
          : "Campaign moved back to draft.",
  };
}
export async function submitCampaignEntry(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const config = applicationConfig();
  if (!config.enabled || !config.configured)
    return { error: "Public campaigns are not enabled yet." };
  if (form.get("website"))
    return { error: "Could not submit your response. Please try again." };
  const completedTaskIds = form
    .getAll("completedTaskIds")
    .map((v) => String(v))
    .filter(Boolean);
  const input = publicSubmissionSchema.safeParse({
    workspaceSlug: form.get("workspaceSlug"),
    campaignSlug: form.get("campaignSlug"),
    participantName: String(form.get("participantName") || ""),
    participantContact: String(form.get("participantContact") || ""),
    completedTaskIds,
    feedback: String(form.get("feedback") || ""),
    revision: Number(form.get("revision")),
    requestId: form.get("requestId"),
    taskResponses: Object.fromEntries(
      [...form.entries()]
        .filter(
          ([name, value]) =>
            name.startsWith("taskResponse:") &&
            typeof value === "string" &&
            value.trim(),
        )
        .map(([name, value]) => [name.slice(13), value]),
    ),
    taskOutcomes: Object.fromEntries(
      [...form.entries()]
        .filter(
          ([name, value]) =>
            name.startsWith("taskOutcome:") &&
            typeof value === "string" &&
            value.trim(),
        )
        .map(([name, value]) => [name.slice(12), String(value).trim()]),
    ),
    consent: form.get("consent") === "on",
  });
  if (!input.success) return { error: input.error.issues[0].message };
  const i = input.data;
  try {
    let db = supabasePublic();
    try {
      const serverDb = await supabaseServer();
      const {
        data: { user },
      } = await serverDb.auth.getUser();
      if (user) db = serverDb;
    } catch {
      /* Anonymous participation falls back to supabasePublic(). */
    }
    let { error } = await db.rpc("submit_campaign_entry", {
      p_workspace_slug: i.workspaceSlug,
      p_campaign_slug: i.campaignSlug,
      p_participant_name: i.participantName,
      p_participant_contact: i.participantContact,
      p_completed_task_ids: i.completedTaskIds,
      p_feedback: i.feedback,
      p_expected_revision: i.revision,
      p_request_id: i.requestId,
      p_task_responses: i.taskResponses,
      p_consent: i.consent,
      p_task_outcomes: i.taskOutcomes,
    });
    if (error?.code === "PGRST202") {
      // Fallback when migration 14 (task_outcomes) has not been applied on hosted Supabase yet.
      ({ error } = await db.rpc("submit_campaign_entry", {
        p_workspace_slug: i.workspaceSlug,
        p_campaign_slug: i.campaignSlug,
        p_participant_name: i.participantName,
        p_participant_contact: i.participantContact,
        p_completed_task_ids: i.completedTaskIds,
        p_feedback: i.feedback,
        p_expected_revision: i.revision,
        p_request_id: i.requestId,
        p_task_responses: i.taskResponses,
        p_consent: i.consent,
      }));
    }
    if (error) {
      if (error.message?.includes("not accepting responses"))
        return {
          error:
            "This campaign is paused, has not started, or has ended. Reload the page to check its current availability.",
        };
      if (error.message?.includes("version changed"))
        return {
          error:
            "This campaign was updated. Reload the page and review the latest steps before submitting.",
        };
      if (error.message?.includes("too many responses"))
        return {
          error:
            "This campaign is receiving many responses. Please try again in a minute.",
        };
      if (error.message?.includes("response limit reached"))
        return {
          error:
            "This campaign has reached its response limit. Please contact the campaign team.",
        };
      if (error.message?.includes("already submitted"))
        return {
          error:
            "This response was already submitted. Reload the page to start a new response.",
        };
      if (error.code === "PGRST202")
        return {
          error:
            "Campaign participation is being updated. Please try again shortly.",
        };
      if (error.message?.includes("required tasks"))
        return {
          error:
            "For each required step, mark it Done or choose Got stuck and add a brief note on what blocked you.",
        };
      if (error.code === "42501")
        return { error: "This campaign is no longer accepting submissions." };
      return { error: "Could not submit your response. Please try again." };
    }
    return {
      success: "Submission recorded. Thank you for helping shape this product.",
    };
  } catch {
    return { error: "Campaign submission is temporarily unavailable." };
  }
}

export async function reviewCampaignSubmission(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const input = z
    .object({
      workspaceId: z.uuid(),
      submissionId: z.uuid(),
      status: z.enum(["new", "reviewed", "needs_followup"]),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success)
    return { error: "Choose a valid response and review status." };
  const { workspaceId, submissionId, status } = input.data;
  const { db, role } = await requireWorkspace(workspaceId);
  if (role === "viewer") return { error: "Your role is read-only." };
  const { error } = await db.rpc("review_campaign_submission", {
    p_workspace_id: workspaceId,
    p_submission_id: submissionId,
    p_status: status,
  });
  if (error) return failure(error);
  revalidatePath(`/app/w/${workspaceId}/campaigns`, "layout");
  return { success: "Review status saved." };
}
