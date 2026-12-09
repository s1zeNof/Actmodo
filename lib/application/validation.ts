import { z } from "zod";
const name = z.string().trim().min(2).max(80);
const slug = z
  .string()
  .regex(
    /^[a-z0-9][a-z0-9-]{1,47}$/,
    "Use 2–48 lowercase letters, numbers or hyphens.",
  );
export const onboardingSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  workspaceName: name,
  workspaceSlug: slug,
  projectName: name,
});
export const projectSchema = z.object({
  workspaceId: z.uuid(),
  name,
  slug,
  description: z.string().trim().max(2000),
});
export const sourceSchema = z
  .object({
    workspaceId: z.uuid(),
    projectId: z.uuid(),
    title: z.string().trim().min(2).max(120),
    kind: z.enum(["note", "url"]),
    content: z.string().trim().min(1).max(30000),
  })
  .superRefine((value, context) => {
    if (value.kind === "url") {
      try {
        const u = new URL(value.content);
        if (
          !["https:", "http:"].includes(u.protocol) ||
          u.username ||
          u.password
        )
          throw new Error();
      } catch {
        context.addIssue({
          code: "custom",
          path: ["content"],
          message: "Use a valid HTTP(S) URL without credentials.",
        });
      }
    }
  });
export const invitationSchema = z.object({
  workspaceId: z.uuid(),
  email: z.email().max(254),
  role: z.enum(["admin", "member", "viewer"]),
});
export type ActionState = { error?: string; success?: string };
