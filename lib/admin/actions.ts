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
      operation: z.enum(["access", "workspace", "campaign"]),
      targetId: z.uuid(),
      confirmed: z.literal("on"),
      value: z.string().max(80),
      ai: z.enum(["on", "off"]).optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return { error: "Review the change and tick the confirmation box." };
  const { db } = await requirePlatformAdmin();
  const i = parsed.data;
  let result;
  if (i.operation === "access") {
    if (!["enable", "disable"].includes(i.value))
      return { error: "Choose a valid access state." };
    result = await db.rpc("admin_set_access", {
      p_user_id: i.targetId,
      p_enabled: i.value === "enable",
    });
  } else if (i.operation === "workspace")
    result = await db.rpc("admin_set_workspace", {
      p_workspace_id: i.targetId,
      p_plan_key: i.value,
      p_ai_enabled: i.ai === "on",
    });
  else {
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
