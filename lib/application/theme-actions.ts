"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireWorkspace } from "./data";
import { campaignThemeSchema } from "./campaign-theme";
import type { ActionState } from "./validation";

const saveThemeInputSchema = z.object({
  workspaceId: z.uuid(),
  campaignId: z.uuid(),
  theme: campaignThemeSchema,
});

const saveBrandKitInputSchema = z.object({
  workspaceId: z.uuid(),
  theme: campaignThemeSchema,
});

export async function saveCampaignTheme(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  let rawTheme: unknown;
  try {
    rawTheme = JSON.parse(String(form.get("themeJson") || "{}"));
  } catch {
    return { error: "Theme settings could not be parsed." };
  }
  const parsed = saveThemeInputSchema.safeParse({
    workspaceId: form.get("workspaceId"),
    campaignId: form.get("campaignId"),
    theme: rawTheme,
  });
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ||
        "Check your colors, URLs (must start with https://), and text lengths.",
    };
  }
  const { workspaceId, campaignId, theme } = parsed.data;
  const { db, role } = await requireWorkspace(workspaceId);
  if (role === "viewer") return { error: "Your role is read-only." };
  const { error } = await db.rpc("set_campaign_theme", {
    p_workspace_id: workspaceId,
    p_campaign_id: campaignId,
    p_theme_config: theme,
  });
  if (error) {
    if (error.code === "PGRST202") {
      return {
        error:
          "Apply migration 15 (202612120005_campaign_themes.sql) in Supabase to save campaign themes.",
      };
    }
    return { error: "Could not save campaign design. Please try again." };
  }
  revalidatePath(`/app/w/${workspaceId}/campaigns/${campaignId}`);
  return {
    success:
      "Design saved to draft. Click Publish campaign to make it live on the public page.",
  };
}

export async function saveWorkspaceBrandKit(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  let rawTheme: unknown;
  try {
    rawTheme = JSON.parse(String(form.get("themeJson") || "{}"));
  } catch {
    return { error: "Brand Kit settings could not be parsed." };
  }
  const parsed = saveBrandKitInputSchema.safeParse({
    workspaceId: form.get("workspaceId"),
    theme: rawTheme,
  });
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ||
        "Check your colors and URLs before saving the Brand Kit.",
    };
  }
  const { workspaceId, theme } = parsed.data;
  const { db, role } = await requireWorkspace(workspaceId);
  if (role !== "owner" && role !== "admin") {
    return { error: "Only workspace owners or admins can update the Brand Kit." };
  }
  const { error } = await db.rpc("set_workspace_brand_kit", {
    p_workspace_id: workspaceId,
    p_theme_config: theme,
  });
  if (error) {
    if (error.code === "PGRST202") {
      return {
        error:
          "Apply migration 15 (202612120005_campaign_themes.sql) in Supabase to save the workspace Brand Kit.",
      };
    }
    return { error: "Could not save workspace Brand Kit." };
  }
  revalidatePath(`/app/w/${workspaceId}/campaigns`);
  return { success: "Workspace Brand Kit updated." };
}
