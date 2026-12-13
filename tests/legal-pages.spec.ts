import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { spawn } from "node:child_process";

test("legal routes render canonical metadata and authenticated export returns private attachments", async ({
  page,
  request,
}) => {
  test.setTimeout(60000);
  const userA = "10000000-0000-4000-8000-000000000001";
  const userB = "10000000-0000-4000-8000-000000000002";
  // Loopback Auth/RPC adapter. Export SQL isolation is independently exercised by PGlite.
  const backend = createServer((req, res) => {
    const jwt = (req.headers.authorization || "").replace("Bearer ", "");
    let id = "";
    try {
      id = JSON.parse(
        Buffer.from(jwt.split(".")[1], "base64url").toString(),
      ).sub;
    } catch {}
    res.setHeader("Content-Type", "application/json");
    const valid = id === userA || id === userB;
    if (req.url === "/auth/v1/user" && valid) {
      res.end(
        JSON.stringify({
          id,
          email: id === userA ? "alice@example.invalid" : "bob@example.invalid",
          aud: "authenticated",
          role: "authenticated",
          created_at: "2026-01-01T00:00:00Z",
          user_metadata: {
            name: id === userA ? "Alice" : "Bob",
            provider_token: "SECRET",
          },
        }),
      );
    } else if (req.url === "/rest/v1/rpc/has_early_access")
      res.end(JSON.stringify(valid));
    else if (req.url === "/rest/v1/rpc/export_my_personal_data" && valid) {
      res.end(
        JSON.stringify({
          profile: { id, display_name: id === userA ? "Alice" : "Bob" },
          memberships: [],
          recent_audit_events: [],
        }),
      );
    } else {
      res.statusCode = 401;
      res.end(JSON.stringify({ error: "Unauthorized" }));
    }
  });
  await new Promise<void>((resolve) => backend.listen(0, "127.0.0.1", resolve));
  const address = backend.address() as { port: number };
  const port = 3138;
  const base = "http://127.0.0.1:" + port;
  const next = spawn(
    process.execPath,
    [
      require.resolve("next/dist/bin/next"),
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(port),
    ],
    {
      env: {
        ...process.env,
        SITE_URL: "https://www.actmodo.com",
        ANALYTICS_ENABLED: "false",
        SUPABASE_URL: "http://127.0.0.1:" + address.port,
        SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local_browser_fixture",
        APP_ACCESS_MODE: "invite-only",
        APP_AUTH_ORIGIN: base,
      },
      stdio: "ignore",
    },
  );
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      try {
        const r = await fetch(base + "/terms");
        if (r.ok) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    expect(ready).toBe(true);
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === base
        ? route.continue()
        : route.abort(),
    );
    for (const [path, title] of [
      ["privacy", "Privacy Policy"],
      ["terms", "Terms of Service"],
    ]) {
      const response = await page.goto(base + "/" + path);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        "https://www.actmodo.com/" + path,
      );
      await expect(page).toHaveTitle(title + " | Actmodo");
      await expect(
        page.getByRole("link", { name: "hello@actmodo.xyz" }).first(),
      ).toBeVisible();
    }
    const sitemap = await request.get(base + "/sitemap.xml");
    expect(await sitemap.text()).toContain("https://www.actmodo.com/privacy");
    expect(await sitemap.text()).toContain("https://www.actmodo.com/terms");
    for (const id of [userA, userB]) {
      const token = [
        Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
          "base64url",
        ),
        Buffer.from(
          JSON.stringify({
            sub: id,
            aud: "authenticated",
            role: "authenticated",
            exp: Math.floor(Date.now() / 1000) + 3600,
          }),
        ).toString("base64url"),
        "synthetic",
      ].join(".");
      const value =
        "base64-" +
        Buffer.from(
          JSON.stringify({
            access_token: token,
            refresh_token: "local-only",
            token_type: "bearer",
            expires_at: Math.floor(Date.now() / 1000) + 3600,
            user: { id },
          }),
        ).toString("base64url");
      const result = await request.get(base + "/app/profile/export", {
        headers: { cookie: "sb-127-auth-token=" + value },
        maxRedirects: 0,
      });
      expect(result.status()).toBe(200);
      expect(result.headers()["cache-control"]).toBe("private, no-store");
      expect(result.headers()["content-disposition"]).toBe(
        'attachment; filename="actmodo-personal-data.json"',
      );
      const body = await result.json();
      expect(body.account.id).toBe(id);
      expect(body.personal_data.profile.id).toBe(id);
      expect(JSON.stringify(body)).not.toContain(id === userA ? userB : userA);
      expect(JSON.stringify(body)).not.toContain("SECRET");
    }
    const anonymous = await request.get(base + "/app/profile/export", {
      maxRedirects: 0,
    });
    expect([303, 307]).toContain(anonymous.status());
    expect(anonymous.headers()["content-disposition"]).toBeUndefined();
  } finally {
    next.kill();
    await new Promise<void>((resolve) => backend.close(() => resolve()));
  }
});
