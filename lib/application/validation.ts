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
export const TASK_KINDS = [
  "learn",
  "test",
  "action",
  "feedback",
  "quiz",
  "poll",
  "rating",
  "proof",
  "bug_report",
] as const;

export const taskLinkSchema = z.object({
  label: z.string().trim().min(1).max(60),
  url: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => /^https:\/\/[^\s]+$/i.test(v),
      "Button URL must start with https://",
    ),
  newTab: z.boolean().optional(),
  style: z.enum(["primary", "secondary"]).optional(),
});

export const taskConfigSchema = z
  .object({
    options: z.array(z.string().trim().min(1).max(120)).min(2).max(6).optional(),
    correctOptionIndex: z.number().int().min(0).max(5).optional(),
    scale: z.union([z.literal(5), z.literal(10)]).optional(),
    lowLabel: z.string().trim().max(40).optional(),
    highLabel: z.string().trim().max(40).optional(),
    proofKind: z.enum(["url", "tx_hash", "text"]).optional(),
    proofPlaceholder: z.string().trim().max(120).optional(),
    links: z.array(taskLinkSchema).max(10).optional(),
  })
  .optional();

export const campaignTaskSchema = z.object({
  kind: z.enum(TASK_KINDS),
  title: z.string().trim().min(2).max(120),
  instruction: z.string().trim().max(1000),
  required: z.boolean(),
  config: taskConfigSchema,
});
export const createCampaignSchema = z.object({
  workspaceId: z.uuid(),
  projectId: z.uuid(),
  title: z.string().trim().min(2).max(120),
  slug,
  goal: z.string().trim().max(2000),
  summary: z.string().trim().max(2000),
  draftSource: z.enum(["manual", "template"]),
  templateId: z.enum([
    "onboarding",
    "feedback",
    "testnet",
    "learning",
    "blank",
  ]),
});
export const updateCampaignSchema = z.object({
  workspaceId: z.uuid(),
  campaignId: z.uuid(),
  title: z.string().trim().min(2).max(120),
  slug,
  goal: z.string().trim().max(2000),
  summary: z.string().trim().max(2000),
  tasks: z.array(campaignTaskSchema).max(25),
});
export const campaignStatusSchema = z.object({
  workspaceId: z.uuid(),
  campaignId: z.uuid(),
  status: z.enum(["draft", "published", "archived"]),
});
export const TASK_OUTCOMES = ["done", "stuck", "skipped"] as const;
export type TaskOutcome = (typeof TASK_OUTCOMES)[number];

export const publicSubmissionSchema = z.object({
  workspaceSlug: slug,
  campaignSlug: slug,
  participantName: z.string().trim().max(80),
  participantContact: z.string().trim().max(160),
  completedTaskIds: z.array(z.uuid()).max(25),
  feedback: z.string().trim().min(2).max(2000),
  revision: z.number().int().positive(),
  requestId: z.uuid(),
  taskResponses: z
    .record(z.uuid(), z.string().trim().max(2000))
    .refine((value) => Object.keys(value).length <= 25),
  taskOutcomes: z
    .record(z.uuid(), z.enum(TASK_OUTCOMES))
    .refine((value) => Object.keys(value).length <= 25)
    .default({}),
  consent: z.literal(true, {
    error: "Please agree to share your response with the campaign team.",
  }),
});
export type ActionState = { error?: string; success?: string };
