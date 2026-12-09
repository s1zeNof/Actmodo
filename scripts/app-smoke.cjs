const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs");
const base = process.env.APP_SMOKE_URL || "http://127.0.0.1:3103";
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1100 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${base}/app/preview`);
    await page
      .getByRole("heading", { name: "A clear space. A little momentum." })
      .waitFor();
    fs.mkdirSync("test-results", { recursive: true });
    await page.screenshot({
      path: "test-results/app-desktop.png",
      fullPage: true,
    });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page
      .getByRole("button", { name: "Open workspace menu", exact: true })
      .click();
    await expect(page.locator("aside")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: "Open workspace menu", exact: true }),
    ).toBeFocused();
    await page
      .getByRole("button", { name: "Search projects and pages" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.screenshot({
      path: "test-results/app-mobile.png",
      fullPage: true,
    });
    for (const route of [
      "/app/onboarding",
      "/app/invitations",
      "/app/w/10000000-0000-4000-8000-000000000001/projects",
    ]) {
      await page.goto(base + route);
      await expect(
        page.getByRole("heading", { name: /A little space to build/ }),
      ).toBeVisible();
    }
    await page.goto(base + "/app/login");
    await expect(page.getByLabel("Email address", { exact: true })).toHaveCount(
      0,
    );
    expect(
      await page.locator('meta[name="robots"]').getAttribute("content"),
    ).toContain("noindex");
    expect(errors).toEqual([]);
    console.log(
      "PASS: preview, 320/390/768/1440, sidebar/search, closed protected routes, no public sign-up, noindex, no page errors. No external services called.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
