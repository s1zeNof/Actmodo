const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
require("@next/env").loadEnvConfig(process.cwd());
const expectedSite = new URL(process.env.SITE_URL || "https://www.actmodo.xyz")
  .origin;
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1100 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:3100");
  await page.getByRole("heading", { name: /Turn community/ }).waitFor();
  await page.screenshot({ path: "docs/desktop.png", fullPage: true });
  await page.getByRole("tab", { name: "Product Teams", exact: true }).click();
  await page
    .getByRole("heading", { name: "A gap between users and the roadmap." })
    .waitFor();
  await page.getByRole("button", { name: "Analytics", exact: true }).click();
  await page.getByText("Community activity", { exact: true }).waitFor();
  await page.getByText("Is the product live already?", { exact: true }).click();
  assert(await page.getByText(/Actmodo is in development/).isVisible());
  // Never send generated test contacts to a real Brevo list.
  await page.route("**/api/waitlist", (route) =>
    route.fulfill({
      status: 201,
      contentType: "application/json",
      body: '{"ok":true}',
    }),
  );
  await page
    .getByLabel("Work email", { exact: true })
    .fill("ui-check@example.com");
  await page.getByRole("checkbox").check();
  await page
    .locator("form")
    .getByRole("button", { name: "Join Waitlist" })
    .click();
  await page.getByRole("button", { name: "You’re on the list" }).waitFor();
  assert(await page.getByRole("status").textContent());
  await page.unroute("**/api/waitlist");
  await page.reload();
  await page.route("**/api/waitlist", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: '{"error":"Please try again shortly."}',
    }),
  );
  await page
    .getByLabel("Work email", { exact: true })
    .fill("ui-check@example.com");
  await page.getByRole("checkbox").check();
  await page
    .locator("form")
    .getByRole("button", { name: "Join Waitlist" })
    .click();
  await page.getByText("Please try again shortly.", { exact: true }).waitFor();
  await page.unroute("**/api/waitlist");
  assert.equal(
    await page.locator('link[rel="canonical"]').getAttribute("href"),
    expectedSite,
  );
  assert.equal(
    await page.locator('meta[property="og:url"]').getAttribute("content"),
    expectedSite,
  );
  assert.equal(
    await page.locator('meta[name="twitter:card"]').getAttribute("content"),
    "summary_large_image",
  );
  assert.equal(
    await page.locator('a[href="mailto:hello@actmodo.xyz"]').count(),
    1,
  );
  const robots = await page.request.get("http://127.0.0.1:3100/robots.txt");
  assert.equal(robots.status(), 200);
  assert((await robots.text()).includes(`${expectedSite}/sitemap.xml`));
  const sitemap = await page.request.get("http://127.0.0.1:3100/sitemap.xml");
  assert.equal(sitemap.status(), 200);
  assert((await sitemap.text()).includes(`<loc>${expectedSite}</loc>`));
  const og = await page.request.get("http://127.0.0.1:3100/og.png");
  assert.equal(og.status(), 200);
  assert(og.headers()["content-type"].includes("image/png"));
  for (const path of [
    "/favicon.ico",
    "/icon.svg",
    "/apple-icon.png",
    "/brand/wordmark.svg",
  ]) {
    const asset = await page.request.get(`http://127.0.0.1:3100${path}`);
    assert.equal(asset.status(), 200, path);
  }
  for (const width of [390, 320, 768]) {
    await page.setViewportSize({ width, height: 844 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      `Overflow at ${width}`,
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Features", exact: true })
    .click();
  assert.equal(
    await page
      .getByRole("button", { name: "Open navigation" })
      .getAttribute("aria-expanded"),
    "false",
  );
  await page.goto("http://127.0.0.1:3100");
  await page.screenshot({ path: "docs/mobile.png", fullPage: true });
  const invalid = await page.request.post(
    "http://127.0.0.1:3100/api/waitlist",
    { data: { email: "bad", consent: "on" } },
  );
  assert.equal(invalid.status(), 400);
  const noConsent = await page.request.post(
    "http://127.0.0.1:3100/api/waitlist",
    { data: { email: "check@example.com" } },
  );
  assert.equal(noConsent.status(), 400);
  const trap = await page.request.post("http://127.0.0.1:3100/api/waitlist", {
    data: { website: "spam" },
  });
  assert.equal(trap.status(), 200);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log(
    "PASS: desktop/mobile rendering, no overflow at 320/390/768, tabs, dashboard, FAQ, mobile menu, consented form, invalid-email/consent/honeypot API checks, no browser errors.",
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
