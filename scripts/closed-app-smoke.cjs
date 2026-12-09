// Run against a local server with VERCEL=1, VERCEL_ENV=production,
// APP_PREVIEW_ENABLED=true and application access left closed. Read-only requests.
const assert = require("node:assert/strict");
const base = process.env.APP_CLOSED_SMOKE_URL || "http://127.0.0.1:3104";
(async () => {
  const preview = await fetch(base + "/app/preview");
  assert.equal(preview.status, 404);
  for (const path of [
    "/app/onboarding",
    "/app/invitations",
    "/app/w/10000000-0000-4000-8000-000000000001/projects",
  ]) {
    const response = await fetch(base + path, { redirect: "manual" });
    assert.equal(response.status, 307);
    assert.equal(
      new URL(response.headers.get("location"), base).pathname,
      "/app",
    );
  }
  const login = await fetch(base + "/app/login");
  const html = await login.text();
  assert(!html.includes('name="email"'));
  assert(login.headers.get("cache-control").includes("no-store"));
  const callback = await fetch(
    base + "/auth/callback?next=https://evil.example",
    { redirect: "manual" },
  );
  assert(!callback.headers.get("location").includes("evil.example"));
  console.log(
    "PASS: Vercel-mode preview blocked with 404 despite flag; private routes closed, no public login, no-store and no callback open redirect.",
  );
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
