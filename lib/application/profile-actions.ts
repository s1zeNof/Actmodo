"use server";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "./data";
import { authOrigin } from "./config";
import { SITE_URL } from "../site";
import { normalizeAvatar } from "./logo-image";
import { userAvatarUrl } from "./logo-url";
import {
  normalizeReferralCode,
  REFERRAL_COOKIE,
} from "./referrals";
import {
  emailChangeSchema,
  passwordChangeSchema,
  profileUpdateSchema,
} from "./profile-validation";
import { supabaseServer } from "../supabase/server";

type ActionState = { error?: string; success?: string };

export async function updateProfile(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const rawInterests = form
    .getAll("interests")
    .map((v) => String(v).trim().toLowerCase())
    .filter(Boolean);
  const parsed = profileUpdateSchema.safeParse({
    displayName: String(form.get("displayName") || ""),
    username: String(form.get("username") || ""),
    bio: String(form.get("bio") || ""),
    language: String(form.get("language") || "en"),
    timezone: String(form.get("timezone") || "UTC"),
    interests: [...new Set(rawInterests)],
  });
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ||
        "Check your profile fields and try again.",
    };
  }
  const { db } = await requireUser();
  const { displayName, username, bio, language, timezone, interests } =
    parsed.data;
  let { error } = await db.rpc("update_my_profile", {
    p_display_name: displayName,
    p_username: username || null,
    p_bio: bio,
    p_language: language,
    p_timezone: timezone,
    p_interests: interests,
  });
  if (error?.code === "PGRST202") {
    // Graceful fallback if migration 21 has not been applied yet
    ({ error } = await db.rpc("update_my_profile", {
      p_display_name: displayName,
      p_username: username || null,
      p_bio: bio,
      p_language: language,
      p_timezone: timezone,
    }));
  }
  if (error) {
    if (error.code === "PGRST202") {
      return {
        error:
          "Apply migration 17 (202612130002_account_profile.sql) in Supabase to save profile updates.",
      };
    }
    if (error.code === "23505" || /already taken/i.test(error.message)) {
      return { error: "This username is already taken. Try another one." };
    }
    if (/reserved/i.test(error.message)) {
      return { error: "This username is reserved. Please choose another." };
    }
    return { error: "Could not save profile changes. Please try again." };
  }
  revalidatePath("/app/profile");
  revalidatePath("/app");
  return { success: "Profile updated." };
}

export async function uploadProfileAvatar(
  _: ActionState & { url?: string },
  form: FormData,
): Promise<ActionState & { url?: string }> {
  try {
    const { db, user } = await requireUser();
    const file = form.get("avatar");
    if (!(file instanceof File) || !file.size) {
      return { error: "Choose a PNG, JPEG or WebP image." };
    }
    let bytes: Buffer;
    try {
      bytes = await normalizeAvatar(file);
    } catch (error) {
      return {
        error:
          error instanceof Error && /Choose/.test(error.message)
            ? error.message
            : "This image could not be opened. Choose another file.",
      };
    }

    const existing = await db
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    const previousPath =
      (existing.data?.avatar_path as string | null | undefined) || null;

    const path = `${user.id}/${randomUUID()}.webp`;
    const uploaded = await db.storage
      .from("user-avatars")
      .upload(path, bytes, { contentType: "image/webp", upsert: false });
    if (uploaded.error) {
      return {
        error:
          "Avatar upload failed. Make sure migration 17 (user-avatars bucket) is applied in Supabase.",
      };
    }

    const saved = await db.rpc("set_my_avatar", { p_path: path });
    if (saved.error) {
      await db.storage.from("user-avatars").remove([path]);
      if (saved.error.code === "PGRST202") {
        return {
          error:
            "Apply migration 17 (202612130002_account_profile.sql) in Supabase to save avatars.",
        };
      }
      return { error: "Avatar could not be saved." };
    }

    if (previousPath && previousPath !== path) {
      await db.storage.from("user-avatars").remove([previousPath]);
    }
    revalidatePath("/app/profile");
    revalidatePath("/app");
    return {
      url: userAvatarUrl(path, process.env.SUPABASE_URL) || undefined,
      success: "Avatar updated.",
    };
  } catch {
    return {
      error: "Avatar upload failed unexpectedly. Please try a smaller PNG, JPEG or WebP image.",
    };
  }
}

export async function removeProfileAvatar(
  _: ActionState,
): Promise<ActionState> {
  const { db, user } = await requireUser();
  const existing = await db
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  const previousPath =
    (existing.data?.avatar_path as string | null | undefined) || null;

  const { error } = await db.rpc("set_my_avatar", { p_path: null });
  if (error) {
    if (error.code === "PGRST202") {
      return {
        error:
          "Apply migration 17 (202612130002_account_profile.sql) in Supabase first.",
      };
    }
    return { error: "Could not remove avatar." };
  }
  if (previousPath) {
    await db.storage.from("user-avatars").remove([previousPath]);
  }
  revalidatePath("/app/profile");
  revalidatePath("/app");
  return { success: "Avatar removed." };
}

export async function requestEmailChange(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const parsed = emailChangeSchema.safeParse({
    email: String(form.get("email") || ""),
  });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || "Enter a valid email address.",
    };
  }
  const { db, user } = await requireUser();
  const nextEmail = parsed.data.email.trim().toLowerCase();
  if (nextEmail === (user.email || "").toLowerCase()) {
    return { error: "That is already your current email address." };
  }
  const origin = authOrigin(
    SITE_URL,
    process.env.APP_AUTH_ORIGIN,
    Boolean(process.env.VERCEL || process.env.VERCEL_ENV),
  );
  const { error } = await db.auth.updateUser(
    { email: nextEmail },
    { emailRedirectTo: `${origin}/auth/callback` },
  );
  if (error) {
    return {
      error:
        "Email change could not be started. Verify your email settings and try again.",
    };
  }
  return {
    success:
      "Confirmation link sent. Complete email verification to finish updating your email.",
  };
}

export async function updatePassword(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const parsed = passwordChangeSchema.safeParse({
    password: String(form.get("password") || ""),
    confirmPassword: String(form.get("confirmPassword") || ""),
  });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || "Check your new password.",
    };
  }
  const { db } = await requireUser();
  const { error } = await db.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) {
    return {
      error:
        "Password could not be updated. Re-authenticate if your session is old.",
    };
  }
  return { success: "Password updated." };
}

export async function signOutAllSessions() {
  const { db } = await requireUser();
  await db.auth.signOut({ scope: "global" });
  redirect("/app/login");
}

export async function saveParticipantProgress(input: {
  workspaceSlug: string;
  campaignSlug: string;
  revision: number;
  outcomes: Record<string, string>;
  notes: Record<string, string>;
  interactiveAnswers: Record<string, string>;
}): Promise<{ synced: boolean }> {
  try {
    const db = await supabaseServer();
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) return { synced: false };
    const { error } = await db.rpc("save_my_campaign_progress", {
      p_workspace_slug: input.workspaceSlug,
      p_campaign_slug: input.campaignSlug,
      p_revision: input.revision,
      p_outcomes: input.outcomes,
      p_notes: input.notes,
      p_interactive_answers: input.interactiveAnswers,
    });
    return { synced: !error };
  } catch {
    return { synced: false };
  }
}

export async function claimReferralCode(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const code = normalizeReferralCode(String(form.get("referralCode") || ""));
  if (!code) {
    return {
      error: "Enter a valid referral code (3–30 lowercase letters, numbers, hyphens or underscores).",
    };
  }
  const { db } = await requireUser();
  const { error } = await db.rpc("claim_referral_attribution", {
    p_code: code,
  });
  if (error) {
    if (error.code === "PGRST202") {
      return {
        error:
          "Apply migration 22 (202612140002_referral_program.sql) in Supabase to enable referral codes.",
      };
    }
    if (/own referral/i.test(error.message)) {
      return { error: "You cannot apply your own referral code." };
    }
    if (/already been applied/i.test(error.message)) {
      return { error: "A referral code has already been applied to your account." };
    }
    if (/before publishing/i.test(error.message)) {
      return {
        error:
          "Referral codes must be applied before you publish your first campaign.",
      };
    }
    if (/not found/i.test(error.message)) {
      return { error: "Referral code not found. Double-check and try again." };
    }
    return { error: "Could not apply referral code." };
  }
  try {
    const cookieStore = await cookies();
    cookieStore.delete(REFERRAL_COOKIE);
  } catch {
    /* Ignore cookie deletion issues. */
  }
  revalidatePath("/app/profile");
  return {
    success:
      "Referral code linked! Publish your first campaign in a workspace you own to unlock +3 welcome AI units for your workspace (and +5 for your inviter).",
  };
}

export async function updateReferralWorkspace(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const workspaceId = String(form.get("workspaceId") || "");
  if (!/^[0-9a-f-]{36}$/i.test(workspaceId)) {
    return { error: "Choose a valid workspace you own." };
  }
  const { db } = await requireUser();
  const { error } = await db.rpc("set_my_referral_workspace", {
    p_workspace_id: workspaceId,
  });
  if (error) {
    if (error.code === "PGRST202") {
      return {
        error:
          "Apply migration 22 (202612140002_referral_program.sql) in Supabase first.",
      };
    }
    return { error: "Choose an active workspace that you own." };
  }
  revalidatePath("/app/profile");
  return { success: "Reward destination workspace updated." };
}

export async function requestAccountClosure(_: ActionState, form: FormData): Promise<ActionState> {
  if (form.get("confirmation") !== "DELETE" || form.get("confirmed") !== "on")
    return { error: "Type DELETE and confirm that you want to request account closure." };
  const { db } = await requireUser();
  const { error } = await db.rpc("request_account_closure", {
    p_confirmation: "DELETE", p_confirmed: true,
  });
  if (error) return { error: error.code === "23514"
    ? "You are the sole owner of an active workspace. Transfer ownership first, then refresh this page."
    : "Your request could not be recorded. Contact hello@actmodo.xyz." };
  revalidatePath("/app/profile");
  revalidatePath("/app/admin/deletion-requests");
  return { success: "Account closure requested. The team will review it before any removal. You can cancel below." };
}

export async function cancelAccountClosure(_: ActionState, form: FormData): Promise<ActionState> {
  const id = String(form.get("requestId") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: "Invalid request." };
  const { db } = await requireUser();
  const { error } = await db.rpc("cancel_account_closure", { p_request_id: id });
  if (error) return { error: "The request could not be cancelled. Refresh and try again." };
  revalidatePath("/app/profile");
  revalidatePath("/app/admin/deletion-requests");
  return { success: "Account closure request cancelled." };
}
