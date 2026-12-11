import { test, expect } from "@playwright/test";
import {
  intakeSchema,
  copyCampaignSchema,
  utcInput,
  savedReadiness,
  campaignIntakeState,
} from "../lib/application/campaign-operations";
const values = {
  workspaceId: "20000000-0000-4000-8000-000000000001",
  campaignId: "40000000-0000-4000-8000-000000000001",
  startsAt: "2026-12-11T12:00",
  endsAt: "2026-12-11T13:00:00",
  paused: "off",
  limit: "10",
  confirmed: "on",
};
test("intake treats form dates as UTC and rejects normalized invalid calendar dates", () => {
  expect(intakeSchema.parse(values)).toMatchObject({
    startsAt: "2026-12-11T12:00:00.000Z",
    endsAt: "2026-12-11T13:00:00.000Z",
    limit: 10,
  });
  expect(utcInput("2026-12-11T12:00:43Z")).toBe("2026-12-11T12:00:43");
  for (const patch of [
    { startsAt: "2026-02-30T12:00" },
    { startsAt: "2026-12-11T14:00" },
    { startsAt: "2026-12-11T12:00Z" },
    { limit: "0" },
    { limit: "10001" },
    { confirmed: "off" },
  ])
    expect(intakeSchema.safeParse({ ...values, ...patch }).success).toBe(false);
  expect(
    intakeSchema.parse({ ...values, startsAt: "", endsAt: "" }),
  ).toMatchObject({ startsAt: null, endsAt: null });
});
test("readiness checks saved tasks and deadline without claiming live integration verification", () => {
  expect(savedReadiness([], null, 0).map((c) => c.ready)).toEqual([
    false,
    false,
    true,
  ]);
  expect(
    savedReadiness(
      [{ title: "Task", instruction: "Do it" }],
      "2026-12-11T00:00:00Z",
      Date.parse("2026-12-12T00:00:00Z"),
    ).map((c) => c.ready),
  ).toEqual([true, true, false]);
  expect(
    campaignIntakeState(
      { status: "published", starts_at: "2026-12-12T00:00:00Z" },
      0,
      0,
    ),
  ).toBe("scheduled");
  expect(
    campaignIntakeState({ status: "published", responses_paused: true }, 0, 0),
  ).toBe("paused");
  expect(
    campaignIntakeState({ status: "published", response_limit: 1 }, 1, 0),
  ).toBe("full");
  expect(campaignIntakeState({ status: "draft" }, 0, 0)).toBe("draft");
});
test("copy requires an explicit confirmation, stable request UUID and bounded title/handle", () => {
  const input = {
    ...values,
    requestId: "d0000000-0000-4000-8000-000000000001",
    title: "Copy title",
    slug: "copy-title",
  };
  expect(copyCampaignSchema.safeParse(input).success).toBe(true);
  expect(
    copyCampaignSchema.safeParse({ ...input, confirmed: "" }).success,
  ).toBe(false);
  expect(
    copyCampaignSchema.safeParse({ ...input, slug: "https://external.test" })
      .success,
  ).toBe(false);
});
