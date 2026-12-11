"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireWorkspace } from "./data";
import { copyCampaignSchema, intakeSchema } from "./campaign-operations";
import type { ActionState } from "./validation";
export async function updateCampaignIntake(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const input = intakeSchema.safeParse(Object.fromEntries(form));
  if (!input.success)
    return {
      error:
        "Review the change, confirm it, and use valid UTC dates with end after start and a response limit of 1-10,000.",
    };
  const { db, role } = await requireWorkspace(input.data.workspaceId);
  if (role === "viewer")
    return { error: "Your role cannot change campaign intake." };
  const i = input.data;
  const result = await db.rpc("set_campaign_intake", {
    p_workspace_id: i.workspaceId,
    p_campaign_id: i.campaignId,
    p_starts_at: i.startsAt,
    p_ends_at: i.endsAt,
    p_paused: i.paused === "on",
    p_limit: i.limit,
  });
  if (result.error)
    return {
      error:
        "Intake settings could not be saved. Check permissions and migration setup, then try again.",
    };
  revalidatePath(`/app/w/${i.workspaceId}/campaigns/${i.campaignId}`);
  revalidatePath(`/app/w/${i.workspaceId}/campaigns`);
  revalidatePath("/p", "layout");
  return { success: "Campaign intake settings saved." };
}
export async function duplicateCampaign(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const input = copyCampaignSchema.safeParse(Object.fromEntries(form));
  if (!input.success)
    return {
      error:
        "Confirm copying the saved draft, enter a title and a unique lowercase handle (2-48 letters, numbers or hyphens).",
    };
  const { db, role } = await requireWorkspace(input.data.workspaceId);
  if (role === "viewer")
    return { error: "Your role cannot duplicate campaigns." };
  const i = input.data;
  const result = await db.rpc("duplicate_campaign", {
    p_workspace_id: i.workspaceId,
    p_campaign_id: i.campaignId,
    p_title: i.title,
    p_slug: i.slug,
    p_request_id: i.requestId,
  });
  if (result.error || !result.data)
    return {
      error:
        result.error?.code === "23505"
          ? "That handle is already in use. Choose another."
          : result.error?.message?.includes("limit reached")
            ? "Workspace campaign limit reached. A copy was not created."
            : "The copy could not be confirmed. Retry this same form before starting another copy.",
    };
  revalidatePath(`/app/w/${i.workspaceId}/campaigns`);
  redirect(`/app/w/${i.workspaceId}/campaigns/${result.data}`);
}
