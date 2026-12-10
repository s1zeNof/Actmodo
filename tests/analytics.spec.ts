import { test, expect } from "@playwright/test";
import {
  analyticsConfig,
  analyticsPage,
  analyticsDetails,
  GTM_ID,
  GA4_ID,
  trafficChannel,
} from "../lib/analytics/config";
test("analytics is explicitly opt-in at deployment level and always off in preview", () => {
  expect(analyticsConfig({}).enabled).toBe(false);
  expect(
    analyticsConfig({ ANALYTICS_ENABLED: "true", VERCEL_ENV: "preview" })
      .enabled,
  ).toBe(false);
  expect(
    analyticsConfig({ ANALYTICS_ENABLED: "true", VERCEL_ENV: "production" })
      .enabled,
  ).toBe(true);
  expect(GTM_ID).toBe("GTM-5J853CM3");
  expect(GA4_ID).toBe("G-9CCP5BRBPP");
});
test("URLs and dynamic identifiers never enter analytics page descriptors", () => {
  const origin = "https://www.actmodo.xyz";
  expect(
    analyticsPage("/?email=private@example.invalid#token", origin)
      ?.page_location,
  ).toBe(origin + "/");
  const page = analyticsPage(
    "/p/private-team/secret-campaign?email=private@example.invalid",
    origin,
  );
  expect(JSON.stringify(page)).not.toMatch(
    /private-team|secret-campaign|email/,
  );
  for (const path of [
    "/app",
    "/app/admin",
    "/app/w/10000000-0000-4000-8000-000000000001",
    "/auth/callback?code=private",
    "/api/waitlist",
  ])
    expect(analyticsPage(path, origin)).toBeNull();
});
test("event details are allowlisted, not a free-form data layer", () => {
  expect(
    analyticsDetails({
      section: "waitlist",
      percent: 50,
      item_index: 1,
      email: "private@example.invalid",
      feedback: "secret",
      workspaceId: "private",
      href: "https://private.invalid",
    }),
  ).toEqual({ section: "waitlist", percent: 50, item_index: 1 });
  expect(
    analyticsDetails({
      section: "private@example.invalid",
      percent: 99,
      item_index: -1,
    }),
  ).toEqual({});
});
test("traffic attribution uses fixed channel names rather than raw URLs or UTM values", () => {
  expect(
    trafficChannel("?utm_source=twitter&email=private@example.invalid", ""),
  ).toBe("x");
  expect(trafficChannel("?utm_source=private@example.invalid", "")).toBe(
    "other",
  );
  expect(trafficChannel("", "https://t.co/private-token")).toBe("x");
  expect(trafficChannel("", "https://private.invalid/secret")).toBe("other");
  expect(trafficChannel("", "")).toBe("direct");
});
