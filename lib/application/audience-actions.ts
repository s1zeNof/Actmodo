"use server";
import { revalidatePath } from "next/cache";
import { annotationSchema } from "./audience";
import { requireWorkspace } from "./data";
import type { ActionState } from "./validation";
export async function saveAudienceAnnotation(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const input = annotationSchema.safeParse(Object.fromEntries(form));
  if (!input.success)
    return {
      error:
        "Use up to five comma-separated tags (letters, numbers, hyphens; 24 characters each) and a note up to 1,000 characters.",
    };
  const { db, role } = await requireWorkspace(input.data.workspaceId);
  if (!["owner", "admin", "member"].includes(role))
    return { error: "Your role cannot edit audience notes." };
  const result = await db.rpc("annotate_audience", {
    p_workspace_id: input.data.workspaceId,
    p_contact_key: input.data.contactKey,
    p_note: input.data.note,
    p_tags: input.data.tags,
  });
  if (result.error)
    return {
      error:
        "The note could not be saved. Check permissions and database setup, then try again.",
    };
  revalidatePath(`/app/w/${input.data.workspaceId}/audience`, "layout");
  revalidatePath(`/app/w/${input.data.workspaceId}/audience`);
  return { success: "Audience note and tags saved." };
}
