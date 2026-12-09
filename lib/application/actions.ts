"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "../supabase/server";
import { SITE_URL } from "../site";
import { applicationConfig, authOrigin } from "./config";
import { requireUser, requireWorkspace } from "./data";
import { socialProvider, validAuthorizationUrl } from "./auth-flow";
import {
  onboardingSchema,
  projectSchema,
  sourceSchema,
  invitationSchema,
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
  const { data, error } = await db.rpc("create_workspace", {
    p_name: i.workspaceName,
    p_slug: i.workspaceSlug,
    p_project_name: i.projectName,
    p_display_name: i.displayName,
  });
  if (error || !data) return failure(error || {});
  revalidatePath("/app");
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
