"use server";
import { revalidatePath } from "next/cache";
import { requirePlatformAdmin } from "./data";
export async function reviewAccountClosure(form: FormData) {
  const { db } = await requirePlatformAdmin();
  if (form.get("confirmed") !== "on") return;
  const id = String(form.get("requestId") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const { error } = await db.rpc("admin_review_account_closure", {
    p_request_id: id,
  });
  if (error)
    throw new Error("Request could not be reviewed. Refresh and try again.");
  revalidatePath("/app/admin/deletion-requests");
}
