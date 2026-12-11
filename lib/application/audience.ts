import { z } from "zod";
export const annotationSchema = z.object({
  workspaceId: z.uuid(),
  contactKey: z.string().regex(/^[a-f0-9]{32}$/),
  note: z.string().trim().max(1000),
  tags: z
    .string()
    .max(128)
    .transform((value) => [
      ...new Set(
        value
          .split(",")
          .map((tag) => tag.trim().toLowerCase())
          .filter(Boolean),
      ),
    ])
    .pipe(z.array(z.string().regex(/^[a-z0-9][a-z0-9-]{0,23}$/)).max(5)),
});
export function audienceQuery(
  query: Record<string, string | string[] | undefined>,
) {
  const text = (key: string, max: number) =>
    typeof query[key] === "string" ? query[key].trim().slice(0, max) : "";
  const segment = text("segment", 20);
  const page = Number(query.page || 1);
  return {
    search: text("q", 80),
    tag: text("tag", 24),
    segment: ["all", "new", "returning", "followup"].includes(segment)
      ? segment
      : "all",
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10000) : 1,
  };
}
export type AudienceProfile = {
  contact_key: string;
  participant_name: string;
  contact: string;
  responses: number;
  campaigns: number;
  new_responses: number;
  followup: number;
  first_seen: string;
  last_seen: string;
  tags?: string[];
};
export type AudienceDirectory = {
  total: number;
  rows: AudienceProfile[];
  summary: {
    groups: number;
    responses: number;
    returning: number;
    followup: number;
  };
  tags: string[];
};
export type AudienceDetail = {
  profile: AudienceProfile;
  annotation: { note: string; tags: string[]; updated_at?: string };
  rows: {
    id: string;
    campaign_id: string;
    campaign_title: string;
    review_status: string;
    feedback: string;
    campaign_revision: number;
    created_at: string;
  }[];
};
export type CampaignInsights = {
  summary: {
    responses: number;
    new_responses: number;
    reviewed: number;
    followup: number;
  };
  campaign_count: number;
  campaigns: {
    id: string;
    title: string;
    status: string;
    responses: number;
    new_responses: number;
    reviewed: number;
    followup: number;
    last_response: string | null;
  }[];
  daily: { day: string; responses: number }[];
  tasks: {
    campaign_id: string;
    campaign_title: string;
    campaign_revision: number;
    task_id: string;
    title: string;
    submissions: number;
    completed: number;
  }[];
};
