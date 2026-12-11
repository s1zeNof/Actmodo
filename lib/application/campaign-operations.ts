import { z } from "zod";
export function utcInput(value?: string | null) {
  return value ? new Date(value).toISOString().slice(0, 19) : "";
}
const utcDate = z
  .string()
  .refine(
    (value) =>
      !value ||
      (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value) &&
        Number.isFinite(Date.parse(value + "Z")) &&
        new Date(value + "Z").toISOString().slice(0, value.length) === value),
    "Use a valid UTC date and time.",
  )
  .transform((value) => (value ? new Date(value + "Z").toISOString() : null));
export const intakeSchema = z
  .object({
    workspaceId: z.uuid(),
    campaignId: z.uuid(),
    startsAt: utcDate,
    endsAt: utcDate,
    paused: z.enum(["on", "off"]),
    limit: z.coerce.number().int().min(1).max(10000),
    confirmed: z.literal("on"),
  })
  .refine(
    (input) =>
      !input.startsAt ||
      !input.endsAt ||
      Date.parse(input.startsAt) < Date.parse(input.endsAt),
    { message: "End must be after start." },
  );
export const copyCampaignSchema = z.object({
  workspaceId: z.uuid(),
  campaignId: z.uuid(),
  requestId: z.uuid(),
  title: z.string().trim().min(2).max(120),
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,47}$/),
  confirmed: z.literal("on"),
});
export function savedReadiness(
  tasks: { title: string; instruction: string }[],
  endsAt: string | null | undefined,
  now: number,
) {
  return [
    { label: "At least one saved task", ready: tasks.length > 0 },
    {
      label: "Every saved task has a title and instructions",
      ready:
        tasks.length > 0 &&
        tasks.every(
          (t) => t.title.trim().length >= 2 && t.instruction.trim().length >= 2,
        ),
    },
    {
      label: "Response window has not ended",
      ready: !endsAt || Date.parse(endsAt) > now,
    },
  ];
}
export function campaignIntakeState(
  campaign: {
    status: string;
    starts_at?: string | null;
    ends_at?: string | null;
    responses_paused?: boolean;
    response_limit?: number;
  },
  responses: number,
  now: number,
) {
  if (campaign.status !== "published") return campaign.status;
  if (campaign.starts_at && Date.parse(campaign.starts_at) > now)
    return "scheduled";
  if (campaign.ends_at && Date.parse(campaign.ends_at) <= now) return "ended";
  if (campaign.responses_paused) return "paused";
  if (responses >= (campaign.response_limit ?? 10000)) return "full";
  return "open";
}
