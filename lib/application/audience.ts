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
export type BlockInsightRow = {
  campaign_id: string;
  campaign_title: string;
  campaign_revision: number;
  task_id: string;
  kind: "quiz" | "poll" | "rating" | "proof" | "bug_report";
  title: string;
  total_submissions: number;
  done_count: number;
  stuck_count: number;
  quiz_attempts: number;
  quiz_correct: number;
  quiz_accuracy_pct: number;
  poll_votes: number;
  option_counts: Record<string, number>;
  rating_count: number;
  rating_avg: number | null;
  rating_scale: number;
  rating_distribution: Record<string, number>;
  proof_count: number;
  bug_count: number;
  severity_counts: Record<string, number>;
};

export type CampaignInsights = {
  filtered?: boolean;
  blocks?: BlockInsightRow[];
  blocksAvailable?: boolean;
  range?: {
    from_date: string;
    to_date: string;
    days: number;
    prev_from_date: string;
    prev_to_date: string;
    campaign_id: string | null;
  };
  summary: {
    responses: number;
    new_responses: number;
    reviewed: number;
    followup: number;
    prev_responses?: number;
  };
  campaign_count: number;
  campaign_options?: { id: string; title: string; status: string }[];
  campaigns: {
    id: string;
    title: string;
    status: string;
    responses: number;
    new_responses: number;
    reviewed: number;
    followup: number;
    prev_responses?: number;
    last_response: string | null;
  }[];
  daily: { day: string; responses: number; prev_responses?: number }[];
  tasks: {
    campaign_id: string;
    campaign_title: string;
    campaign_revision: number;
    task_id: string;
    title: string;
    submissions: number;
    completed: number;
    stuck?: number;
    skipped?: number;
    new_responses?: number;
    reviewed?: number;
    followup?: number;
  }[];
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseUtcDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() + 1 !== m ||
    date.getUTCDate() !== d
  )
    return null;
  return value;
}

export type InsightsSection = "campaigns" | "tasks" | "daily" | "blocks";

export function insightsQuery(
  query: Record<string, string | string[] | undefined>,
) {
  const text = (key: string, max: number) =>
    typeof query[key] === "string" ? query[key].trim().slice(0, max) : "";
  const rawDays = Number(text("days", 4));
  const days = [7, 14, 30, 90].includes(rawDays) ? rawDays : 30;
  const rawCampaign = text("campaign", 40);
  const campaignId = uuidPattern.test(rawCampaign) ? rawCampaign : null;
  const rawFrom = parseUtcDate(text("from", 10));
  const rawTo = parseUtcDate(text("to", 10));
  let from: string | null = null;
  let to: string | null = null;
  if (rawFrom && rawTo) {
    const startMs = Date.parse(`${rawFrom}T00:00:00Z`);
    const endMs = Date.parse(`${rawTo}T00:00:00Z`);
    const spanDays = Math.round((endMs - startMs) / 86400000);
    if (spanDays >= 0 && spanDays <= 364) {
      from = rawFrom;
      to = rawTo;
    }
  }
  const rawSection = text("section", 16);
  const section: InsightsSection =
    rawSection === "tasks" ||
    rawSection === "daily" ||
    rawSection === "blocks"
      ? rawSection
      : "campaigns";
  return { days, campaignId, from, to, section };
}

function csvCell(value: unknown) {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function insightsCsv(
  data: CampaignInsights,
  section: InsightsSection,
): string {
  const lines: string[] = [];
  if (section === "daily") {
    lines.push(
      ["Date (UTC)", "Responses", "Previous period responses"]
        .map(csvCell)
        .join(","),
    );
    for (const row of data.daily) {
      lines.push(
        [row.day, row.responses, row.prev_responses ?? ""].map(csvCell).join(","),
      );
    }
  } else if (section === "tasks") {
    lines.push(
      [
        "Campaign",
        "Task",
        "Revision",
        "Completed",
        "Got stuck",
        "Skipped",
        "Responses",
        "Completion %",
        "New",
        "Reviewed",
        "Follow-up",
      ]
        .map(csvCell)
        .join(","),
    );
    for (const row of data.tasks) {
      const rate = row.submissions
        ? `${Math.round((row.completed / row.submissions) * 100)}%`
        : "0%";
      lines.push(
        [
          row.campaign_title,
          row.title,
          `v${row.campaign_revision}`,
          row.completed,
          row.stuck ?? 0,
          row.skipped ?? 0,
          row.submissions,
          rate,
          row.new_responses ?? "",
          row.reviewed ?? "",
          row.followup ?? "",
        ]
          .map(csvCell)
          .join(","),
      );
    }
  } else if (section === "blocks") {
    lines.push(
      [
        "Campaign",
        "Step",
        "Block type",
        "Revision",
        "Submissions",
        "Done",
        "Got stuck",
        "Summary metric",
        "Breakdown",
      ]
        .map(csvCell)
        .join(","),
    );
    for (const row of data.blocks || []) {
      let metric = "";
      let breakdown = "";
      if (row.kind === "quiz") {
        metric = `${row.quiz_accuracy_pct}% (${row.quiz_correct}/${row.quiz_attempts} correct)`;
        breakdown = Object.entries(row.option_counts || {})
          .map(([k, v]) => `${k}: ${v}`)
          .join("; ");
      } else if (row.kind === "poll") {
        metric = `${row.poll_votes} votes`;
        breakdown = Object.entries(row.option_counts || {})
          .map(([k, v]) => `${k}: ${v}`)
          .join("; ");
      } else if (row.kind === "rating") {
        metric =
          row.rating_avg !== null
            ? `${row.rating_avg}/${row.rating_scale} (${row.rating_count} ratings)`
            : "0 ratings";
        breakdown = Object.entries(row.rating_distribution || {})
          .map(([k, v]) => `${k}★: ${v}`)
          .join("; ");
      } else if (row.kind === "proof") {
        metric = `${row.proof_count} proofs submitted`;
      } else if (row.kind === "bug_report") {
        metric = `${row.bug_count} reports`;
        breakdown = Object.entries(row.severity_counts || {})
          .map(([k, v]) => `${k}: ${v}`)
          .join("; ");
      }
      lines.push(
        [
          row.campaign_title,
          row.title,
          row.kind,
          `v${row.campaign_revision}`,
          row.total_submissions,
          row.done_count,
          row.stuck_count,
          metric,
          breakdown,
        ]
          .map(csvCell)
          .join(","),
      );
    }
  } else {
    lines.push(
      [
        "Campaign",
        "Status",
        "Responses",
        "Previous period",
        "New",
        "Reviewed",
        "Follow-up",
        "Last response (UTC)",
      ]
        .map(csvCell)
        .join(","),
    );
    for (const row of data.campaigns) {
      lines.push(
        [
          row.title,
          row.status,
          row.responses,
          row.prev_responses ?? "",
          row.new_responses,
          row.reviewed,
          row.followup,
          row.last_response || "",
        ]
          .map(csvCell)
          .join(","),
      );
    }
  }
  return `${lines.join("\r\n")}\r\n`;
}
