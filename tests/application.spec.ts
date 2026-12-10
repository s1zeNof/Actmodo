import { test, expect } from "@playwright/test";
import {
  applicationConfig,
  authOrigin,
  isPublishableKey,
} from "../lib/application/config";
import {
  onboardingSchema,
  projectSchema,
  sourceSchema,
  invitationSchema,
} from "../lib/application/validation";
import { getCampaignProvider } from "../lib/ai/provider";
test("application and local preview fail closed by default", () => {
  expect(applicationConfig({})).toEqual({
    enabled: false,
    configured: false,
    preview: false,
  });
  expect(applicationConfig({ APP_ACCESS_MODE: "public" }).enabled).toBe(false);
  expect(
    applicationConfig({ APP_PREVIEW_ENABLED: "true", VERCEL: "1" }).preview,
  ).toBe(false);
  expect(
    applicationConfig({ APP_PREVIEW_ENABLED: "true", VERCEL_ENV: "preview" })
      .preview,
  ).toBe(false);
  expect(applicationConfig({ APP_PREVIEW_ENABLED: "true" }).preview).toBe(true);
});
test("auth origins never come from incoming hosts or open redirects", () => {
  expect(authOrigin("https://www.actmodo.xyz")).toBe("https://www.actmodo.xyz");
  expect(authOrigin("https://actmodo.com")).toBe("https://actmodo.com");
  expect(authOrigin("https://actmodo.com", "http://localhost:3000")).toBe(
    "http://localhost:3000",
  );
  expect(() =>
    authOrigin("https://actmodo.com", "http://localhost:3000", true),
  ).toThrow();
  expect(() =>
    authOrigin("https://actmodo.com", "https://example.com/path"),
  ).toThrow();
});
test("mutation validation rejects cross-scope IDs and dangerous context URLs", () => {
  expect(
    onboardingSchema.safeParse({
      displayName: "A",
      workspaceName: "Test",
      workspaceSlug: "Test<script>",
      projectName: "Demo",
    }).success,
  ).toBe(false);
  expect(
    projectSchema.safeParse({
      workspaceId: "wrong",
      name: "Test",
      slug: "test",
      description: "",
    }).success,
  ).toBe(false);
  const base = {
    workspaceId: "10000000-0000-4000-8000-000000000001",
    projectId: "10000000-0000-4000-8000-000000000002",
    title: "Docs",
    kind: "url",
  };
  expect(
    sourceSchema.safeParse({ ...base, content: "file:///etc/passwd" }).success,
  ).toBe(false);
  expect(
    sourceSchema.safeParse({
      ...base,
      content: "https://user:secret@example.com",
    }).success,
  ).toBe(false);
  expect(
    sourceSchema.safeParse({ ...base, content: "https://example.com/docs" })
      .success,
  ).toBe(true);
  expect(
    invitationSchema.safeParse({
      workspaceId: base.workspaceId,
      email: "a@example.com",
      role: "owner",
    }).success,
  ).toBe(false);
});
test("AI cannot incur provider costs", () =>
  expect(() => getCampaignProvider({})).toThrow(/not enabled/));
test("service-role credentials are rejected instead of bypassing RLS", () => {
  expect(isPublishableKey("sb_secret_test")).toBe(false);
  const jwt = (role: string) =>
    `header.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.signature`;
  expect(isPublishableKey(jwt("service_role"))).toBe(false);
  expect(isPublishableKey(jwt("anon"))).toBe(true);
  expect(isPublishableKey("sb_publishable_test")).toBe(true);
  expect(
    applicationConfig({
      APP_ACCESS_MODE: "invite-only",
      SUPABASE_URL: "https://test.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: jwt("service_role"),
    }).configured,
  ).toBe(false);
});
