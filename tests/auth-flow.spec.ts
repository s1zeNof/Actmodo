import { test, expect } from "@playwright/test";
import {
  socialProvider,
  validAuthorizationUrl,
  completeSignIn,
  callbackFailure,
} from "../lib/application/auth-flow";

function client(
  options: {
    exchangeError?: unknown;
    identityError?: unknown;
    missingUser?: boolean;
    grantError?: unknown;
    grant?: unknown;
    networkError?: boolean;
  } = {},
) {
  const calls: string[] = [];
  return {
    calls,
    auth: {
      async exchangeCodeForSession(code: string) {
        calls.push(`exchange:${code}`);
        if (options.networkError) throw new Error("private provider failure");
        return { error: options.exchangeError || null };
      },
      async getUser() {
        calls.push("getUser");
        return {
          data: { user: options.missingUser ? null : { id: "confirmed-user" } },
          error: options.identityError || null,
        };
      },
      async signOut(value: { scope: "local" }) {
        calls.push(`signOut:${value.scope}`);
        return {};
      },
    },
    async rpc(name: "has_early_access") {
      calls.push(name);
      return {
        data: options.grant === undefined ? true : options.grant,
        error: options.grantError || null,
      };
    },
  };
}
test("only Google and Discord can initiate social sign-in", () => {
  expect(socialProvider("google")).toBe("google");
  expect(socialProvider("discord")).toBe("discord");
  for (const value of [
    "github",
    "Google",
    "https://evil.example",
    null,
    { provider: "google" },
  ])
    expect(socialProvider(value)).toBeNull();
});
test("OAuth initiation cannot redirect to arbitrary hosts or paths", () => {
  const origin = "https://example.supabase.co";
  expect(
    validAuthorizationUrl(
      origin + "/auth/v1/authorize?provider=google",
      origin,
    ),
  ).toBe(true);
  for (const target of [
    "https://evil.example/auth/v1/authorize",
    origin + ".evil.example/auth/v1/authorize",
    origin + "/auth/v1/callback",
    "javascript:alert(1)",
    "https://user:pass@example.supabase.co/auth/v1/authorize",
  ])
    expect(validAuthorizationUrl(target, origin)).toBe(false);
});
test("every provider must exchange PKCE, verify the user and verify access", async () => {
  const db = client();
  expect(await completeSignIn(db, "test-code")).toBe("/app");
  expect(db.calls).toEqual([
    "exchange:test-code",
    "getUser",
    "has_early_access",
  ]);
});
test("signed-in OAuth users without an explicit grant are denied and locally signed out", async () => {
  const db = client({ grant: false });
  expect(await completeSignIn(db, "test")).toBe("/app/access");
  expect(db.calls).toContain("signOut:local");
});
test("truthy values are not treated as access approval", async () => {
  expect(await completeSignIn(client({ grant: "true" }), "test")).toBe(
    "/app/access",
  );
});
test("missing migrations or access verification errors fail closed", async () => {
  const db = client({ grantError: { message: "sensitive database error" } });
  expect(await completeSignIn(db, "test")).toBe(
    "/app/login?status=unavailable",
  );
  expect(db.calls).toContain("signOut:local");
});
test("expired PKCE never queries private data", async () => {
  const db = client({ exchangeError: {} });
  expect(await completeSignIn(db, "test")).toBe("/app/login?status=expired");
  expect(db.calls).toEqual(["exchange:test", "signOut:local"]);
});
for (const options of [
  { missingUser: true },
  { identityError: { message: "invalid token" } },
])
  test(`invalid session denied ${JSON.stringify(options)}`, async () => {
    const db = client(options);
    expect(await completeSignIn(db, "test")).toBe("/app/login?status=failed");
    expect(db.calls).not.toContain("has_early_access");
  });
test("network failures return a generic retry destination", async () => {
  const db = client({ networkError: true });
  expect(await completeSignIn(db, "test")).toBe(
    "/app/login?status=unavailable",
  );
  expect(db.calls).toContain("signOut:local");
});
test("OAuth cancellation and errors map to fixed local destinations", () => {
  expect(callbackFailure("access_denied")).toBe("/app/login?status=cancelled");
  expect(callbackFailure("https://evil.example")).toBe(
    "/app/login?status=failed",
  );
});
