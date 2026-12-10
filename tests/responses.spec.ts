import { test, expect } from "@playwright/test";
import {
  csvCell,
  responseQuery,
  responsesCsv,
} from "../lib/application/responses";
import { publicSubmissionSchema } from "../lib/application/validation";

test("response pagination and filters reject unsupported values", () => {
  expect(responseQuery({ status: "reviewed", page: "2" })).toEqual({
    status: "reviewed",
    page: 2,
    pageSize: 20,
  });
  for (const page of ["-1", "0", "1.5", "NaN", "Infinity"])
    expect(responseQuery({ page }).page).toBe(1);
  expect(responseQuery({ status: "anything", page: ["1", "2"] }).status).toBe(
    "all",
  );
  expect(responseQuery({ page: "999999" }).page).toBe(10000);
});
test("CSV escapes multiline cells, quotes and spreadsheet formulas", () => {
  for (const value of [
    "=1+1",
    "+SUM(A1:A2)",
    "@SUM(1)",
    "-1+1",
    " \t=HYPERLINK(1)",
    "\r\n=1",
  ])
    expect(csvCell(value)).toMatch(/^"'/);
  expect(csvCell('Plain "quote"\nand a newline')).toBe(
    '"Plain ""quote""\nand a newline"',
  );
  const csv = responsesCsv([
    {
      id: "test",
      created_at: "2026-12-11T10:00:00Z",
      campaign_revision: 1,
      review_status: "new",
      participant_name: "=1+1",
      participant_contact: "",
      completed_task_ids: [],
      feedback: "A clear flow",
    },
  ]);
  expect(csv.startsWith("\ufeff")).toBe(true);
  expect(csv).toContain('"\'=1+1"');
  expect(csv).toContain("A clear flow");
  expect(responsesCsv([], false)).not.toContain("Response ID");
});
test("public participation requires revision, consent, request ID and bounded task responses", () => {
  const input = {
    workspaceSlug: "alpha",
    campaignSlug: "campaign",
    participantName: "",
    participantContact: "",
    completedTaskIds: [],
    feedback: "A useful observation",
    revision: 1,
    requestId: "10000000-0000-4000-8000-000000000001",
    taskResponses: {},
    consent: true,
  };
  expect(publicSubmissionSchema.safeParse(input).success).toBe(true);
  for (const patch of [
    { revision: 0 },
    { requestId: "bad" },
    { consent: false },
    { taskResponses: { unknown: "data" } },
    {
      taskResponses: {
        "10000000-0000-4000-8000-000000000001": "x".repeat(2001),
      },
    },
  ])
    expect(
      publicSubmissionSchema.safeParse({ ...input, ...patch }).success,
    ).toBe(false);
});
