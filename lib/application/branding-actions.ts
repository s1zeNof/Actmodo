"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireWorkspace } from "./data";
import { normalizeLogo } from "./logo-image";
import type { ActionState } from "./validation";

export async function updateWorkspaceLogo(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const id = String(form.get("workspaceId") || "");
  const { db, role, workspace } = await requireWorkspace(id);
  if (!["owner", "admin"].includes(role))
    return { error: "Only workspace owners and admins can change the logo." };
  const remove = form.get("removeLogo") === "true";
  const file = form.get("logo");
  let path: string | null = null;
  if (!remove) {
    if (!(file instanceof File) || !file.size)
      return { error: "Choose a PNG, JPEG, WebP or SVG image." };
    let bytes: Buffer;
    try {
      bytes = await normalizeLogo(file);
    } catch (error) {
      return {
        error:
          error instanceof Error && /Choose/.test(error.message)
            ? error.message
            : "This image could not be opened. Choose another file.",
      };
    }
    path = `${id}/${randomUUID()}.webp`;
    const uploaded = await db.storage
      .from("workspace-logos")
      .upload(path, bytes, { contentType: "image/webp", upsert: false });
    if (uploaded.error)
      return {
        error:
          "Logo upload failed. Please retry; check that the workspace-logo migration is installed.",
      };
  }
  const result = await db.rpc("set_workspace_logo", {
    p_workspace_id: id,
    p_path: path,
  });
  if (result.error) {
    if (path) await db.storage.from("workspace-logos").remove([path]);
    return { error: "The logo could not be saved. Please retry." };
  }
  if (workspace.logo_path)
    await db.storage.from("workspace-logos").remove([workspace.logo_path]);
  revalidatePath("/app", "layout");
  return {
    success: remove ? "Workspace logo removed." : "Workspace logo saved.",
  };
}
