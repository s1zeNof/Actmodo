import { test, expect } from "@playwright/test";
import { annotationSchema, audienceQuery } from "../lib/application/audience";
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
