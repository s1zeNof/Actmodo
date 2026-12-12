"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requirePlatformAdmin } from "./data";
import type { ActionState } from "../application/validation";
export async function adminMutation(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const parsed = z
    .object({
      operation: z.enum([
        "access",
        "account_status",
        "workspace",
        "membership",
        "campaign",
        "plan",
      ]),
      targetId: z.uuid().optional(),
      workspaceId: z.uuid().optional(),
      confirmed: z.literal("on"),
      value: z.string().max(80),
      ai: z.enum(["on", "off"]).optional(),
      status: z.enum(["active", "suspended"]).optional(),
      projectLimit: z.string().optional(),
      memberLimit: z.string().optional(),
      aiLimit: z.string().optional(),
      campaignLimit: z.string().optional(),
      projectOverride: z.string().optional(),
      memberOverride: z.string().optional(),
      aiOverride: z.string().optional(),
      campaignOverride: z.string().optional(),
      reason: z.string().max(240).optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return { error: "Review the change and tick the confirmation box." };
  const { db } = await requirePlatformAdmin();
  const i = parsed.data;
  let result;
  const integer = (raw: string | undefined, min: number, max: number) => {
    if (raw === undefined || !/^\d+$/.test(raw)) return null;
    const value = Number(raw);
    return Number.isSafeInteger(value) && value >= min && value <= max
      ? value
      : null;
  };
  if (i.operation === "plan") {
    const projectLimit = integer(i.projectLimit, 1, 100);
    const memberLimit = integer(i.memberLimit, 1, 1000);
    const aiLimit = integer(i.aiLimit, 0, 100000);
    const campaignLimit = integer(i.campaignLimit, 1, 1000);
    if (
      projectLimit === null ||
      memberLimit === null ||
      aiLimit === null ||
      campaignLimit === null
    )
      return { error: "Enter valid limits for all four plan allowances." };
    result = await db.rpc("admin_upsert_plan", {
      p_key: i.value,
      p_project_limit: projectLimit,
      p_member_limit: memberLimit,
      p_ai_request_limit: aiLimit,
      p_campaign_limit: campaignLimit,
    });
  } else if (i.operation === "membership") {
    if (
      !i.targetId ||
      !i.workspaceId ||
      !["admin", "member", "viewer"].includes(i.value)
    )
      return { error: "Choose a valid workspace member role." };
    result = await db.rpc("admin_set_membership_role", {
      p_workspace_id: i.workspaceId,
      p_user_id: i.targetId,
      p_role: i.value,
    });
  } else if (i.operation === "access") {
    if (!i.targetId) return { error: "Choose an account to update." };
    if (!["enable", "disable"].includes(i.value))
      return { error: "Choose a valid access state." };
    result = await db.rpc("admin_set_access", {
      p_user_id: i.targetId,
      p_enabled: i.value === "enable",
    });
  } else if (i.operation === "account_status") {
    if (!i.targetId || !["active", "suspended"].includes(i.value))
      return { error: "Choose a valid account status." };
    if (i.value === "suspended" && (i.reason || "").trim().length < 5)
      return { error: "Add a brief reason before suspending this account." };
    result = await db.rpc("admin_set_account_status", {
      p_user_id: i.targetId,
      p_status: i.value,
      p_reason: i.value === "suspended" ? (i.reason || "").trim() : null,
    });
  } else if (i.operation === "workspace") {
    if (!i.targetId || !i.status || !i.ai)
      return { error: "Review the workspace settings and choose a status." };
    const projectOverride = i.projectOverride
      ? integer(i.projectOverride, 1, 100)
      : null;
    const memberOverride = i.memberOverride
      ? integer(i.memberOverride, 1, 1000)
      : null;
    const aiOverride = i.aiOverride ? integer(i.aiOverride, 0, 100000) : null;
    const campaignOverride = i.campaignOverride
      ? integer(i.campaignOverride, 1, 1000)
      : null;
    if (
      (i.projectOverride && projectOverride === null) ||
      (i.memberOverride && memberOverride === null) ||
      (i.aiOverride && aiOverride === null) ||
      (i.campaignOverride && campaignOverride === null)
    )
      return { error: "One or more workspace limit overrides are invalid." };
    result = await db.rpc("admin_update_workspace", {
      p_workspace_id: i.targetId,
      p_plan_key: i.value,
      p_ai_enabled: i.ai === "on",
      p_project_override: projectOverride,
      p_member_override: memberOverride,
      p_ai_override: aiOverride,
      p_campaign_override: campaignOverride,
      p_status: i.status,
    });
  } else {
    if (!i.targetId) return { error: "Choose a campaign to moderate." };
    if (!["archived", "draft"].includes(i.value))
      return {
        error:
          "Choose archive or draft. Publishing stays in the campaign editor.",
      };
    result = await db.rpc("admin_set_campaign", {
      p_campaign_id: i.targetId,
      p_status: i.value,
    });
  }
  if (result.error)
    return {
      error: result.error.message?.includes("Platform administrator")
        ? "Platform administrator access must be changed by the project operator."
        : "The change could not be applied. Check the account, plan and permissions.",
    };
  revalidatePath("/app", "layout");
  revalidatePath("/p", "layout");
  return { success: "Change saved and recorded in the admin audit log." };
}
