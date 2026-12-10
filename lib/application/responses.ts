export const REVIEW_STATUSES = ["new", "reviewed", "needs_followup"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export function responseQuery(
  search: Record<string, string | string[] | undefined>,
) {
  const rawStatus = typeof search.status === "string" ? search.status : "all";
  const status = REVIEW_STATUSES.includes(rawStatus as ReviewStatus)
    ? (rawStatus as ReviewStatus)
    : "all";
  const rawPage = typeof search.page === "string" ? Number(search.page) : 1;
  const page =
    Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 10000) : 1;
  return { status, page, pageSize: 20 };
}
export function csvCell(value: unknown) {
  const text = String(value ?? "").replace(/\u0000/g, "");
  // Quote every field and neutralize spreadsheet formula prefixes, including whitespace/control characters.
  const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}
export function responsesCsv(
  rows: {
    id: string;
    participant_name: string;
    participant_contact: string;
    feedback: string;
    created_at: string;
    review_status: string;
    campaign_revision: number;
    completed_task_ids: string[];
    task_responses?: Record<string, string>;
    task_snapshot?: { id: string; title: string }[];
    consent_at?: string | null;
  }[],
  includeHeader = true,
) {
  const headers = [
    "Response ID",
    "Submitted at",
    "Published revision",
    "Review status",
    "Participant",
    "Contact",
    "Completed task IDs",
    "Task responses",
    "Consent recorded at",
    "Feedback",
  ];
  return (
    (includeHeader ? "\ufeff" : "") +
    [
      ...(includeHeader ? [headers.map(csvCell).join(",")] : []),
      ...rows.map((row) =>
        [
          row.id,
          row.created_at,
          row.campaign_revision,
          row.review_status,
          row.participant_name,
          row.participant_contact,
          row.completed_task_ids.join("; "),
          JSON.stringify(row.task_responses || {}),
          row.consent_at || "",
          row.feedback,
        ]
          .map(csvCell)
          .join(","),
      ),
    ].join("\r\n") +
    "\r\n"
  );
}
