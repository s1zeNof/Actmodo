import { test, expect } from "@playwright/test";
import {
  annotationSchema,
  audienceQuery,
  insightsCsv,
  insightsQuery,
} from "../lib/application/audience";
const note = {
  workspaceId: "20000000-0000-4000-8000-000000000001",
  contactKey: "a".repeat(32),
  note: "  Team note  ",
  tags: "Pilot, priority, pilot",
};
test("audience annotations normalize bounded tags without accepting arbitrary structures", () => {
  expect(annotationSchema.parse(note)).toMatchObject({
    note: "Team note",
    tags: ["pilot", "priority"],
  });
  for (const patch of [
    { note: "a".repeat(1001) },
    { tags: "a,b,c,d,e,f" },
    { tags: "<script>" },
    { contactKey: "not-a-key" },
    { workspaceId: "not-a-workspace" },
  ])
    expect(annotationSchema.safeParse({ ...note, ...patch }).success).toBe(
      false,
    );
  expect(annotationSchema.parse({ ...note, note: "", tags: "" }).tags).toEqual(
    [],
  );
});
test("audience filters bound hostile query input and reset pagination safely", () => {
  expect(
    audienceQuery({ page: "-1", segment: "unknown", q: ["unexpected"] }),
  ).toEqual({ page: 1, segment: "all", search: "", tag: "" });
  expect(
    audienceQuery({
      page: "999999",
      q: "x".repeat(100),
      tag: "y".repeat(50),
      segment: "followup",
    }),
  ).toEqual({
    page: 10000,
    search: "x".repeat(80),
    tag: "y".repeat(24),
    segment: "followup",
  });
});
test("insights filters validate UTC dates, range bounds, campaign IDs and export sections", () => {
  expect(
    insightsQuery({
      days: "999",
      campaign: "not-a-uuid",
      from: "2026-02-30",
      to: "2026-03-01",
      section: "unknown",
    }),
  ).toEqual({
    days: 30,
    campaignId: null,
    from: null,
    to: null,
    section: "campaigns",
  });
  expect(
    insightsQuery({
      from: "2026-06-10",
      to: "2026-06-01",
      days: "7",
    }),
  ).toEqual({
    days: 7,
    campaignId: null,
    from: null,
    to: null,
    section: "campaigns",
  });
  expect(
    insightsQuery({
      from: "2025-01-01",
      to: "2026-12-31",
    }),
  ).toMatchObject({ from: null, to: null });
  expect(
    insightsQuery({
      days: "14",
      campaign: "20000000-0000-4000-8000-000000000001",
      from: "2026-12-01",
      to: "2026-12-12",
      section: "tasks",
    }),
  ).toEqual({
    days: 14,
    campaignId: "20000000-0000-4000-8000-000000000001",
    from: "2026-12-01",
    to: "2026-12-12",
    section: "tasks",
  });
});
test("insights CSV export neutralizes spreadsheet formulas and formats all sections", () => {
  const sample = {
    summary: {
      responses: 2,
      new_responses: 1,
      reviewed: 1,
      followup: 0,
      prev_responses: 1,
    },
    campaign_count: 1,
    campaigns: [
      {
        id: "20000000-0000-4000-8000-000000000001",
        title: "=CMD|' /C calc'!A0",
        status: "published",
        responses: 2,
        prev_responses: 1,
        new_responses: 1,
        reviewed: 1,
        followup: 0,
        last_response: "2026-12-12T00:00:00Z",
      },
    ],
    daily: [{ day: "2026-12-12", responses: 2, prev_responses: 1 }],
    tasks: [
      {
        campaign_id: "20000000-0000-4000-8000-000000000001",
        campaign_title: "=SUM(1,1)",
        campaign_revision: 2,
        task_id: "30000000-0000-4000-8000-000000000001",
        title: "+Injected",
        submissions: 2,
        completed: 1,
        new_responses: 1,
        reviewed: 1,
        followup: 0,
      },
    ],
  };
  expect(insightsCsv(sample, "campaigns")).toContain("\"'=CMD|' /C calc'!A0\"");
  expect(insightsCsv(sample, "tasks")).toContain(
    "\"'=SUM(1,1)\",\"'+Injected\",\"v2\",\"1\",\"0\",\"0\",\"2\",\"50%\"",
  );
  expect(insightsCsv(sample, "daily")).toContain("\"2026-12-12\",\"2\",\"1\"");
});
