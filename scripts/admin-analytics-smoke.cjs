const { expect } = require("@playwright/test");
const fs = require("node:fs");
module.exports = async ({ browser, page, base, errors }) => {
  await page.goto(base + "/app/admin");
  await expect(
    page.getByRole("heading", {
      name: "Platform overview",
      exact: true,
    }),
  ).toHaveCount(0);
  await page.goto(base + "/app/admin/waitlist");
  await expect(
    page.getByRole("heading", { name: "Actmodo Waitlist", exact: true }),
  ).toHaveCount(0);
  await fetch("http://127.0.0.1:3111/__fixture/admin?enabled=true");
  await page.goto(base + "/app/admin");
  await expect(
    page.getByRole("heading", {
      name: "Platform overview",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: "View waitlist", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Actmodo Waitlist", exact: true }),
  ).toBeVisible();
  await expect(page.locator('p[role="alert"]')).toContainText(
    "Waitlist is temporarily unavailable",
  );
  await page
    .getByRole("link", { name: "Back to administration", exact: true })
    .click();
  await page
    .getByLabel("Application access", { exact: true })
    .selectOption("disable");
  await page
    .getByLabel("I reviewed this administrative change.", { exact: true })
    .check();
  await page.getByRole("button", { name: "Apply change", exact: true }).click();
  await expect(
    page.getByText("Change saved and recorded in the admin audit log.", {
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByText("Account activity history", { exact: true })
    .last()
    .click();
  await expect(
    page.getByText("project.created", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".a-admin-account-status")).toBeVisible();
  await page
    .locator(".a-admin-account-status select")
    .selectOption("suspended");
  await page
    .getByLabel("Reason (5–240 characters)")
    .fill("Synthetic policy review");
  await page
    .getByLabel("I reviewed this account status change.", { exact: true })
    .check();
  await page
    .getByRole("button", { name: "Suspend account", exact: true })
    .click();
  await expect(
    page.getByText("Change saved and recorded in the admin audit log.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Workspaces", exact: true }).click();
  await expect(page.getByLabel("Assigned plan", { exact: true })).toBeVisible();
  await page
    .getByText("Workspace members and recent activity", { exact: true })
    .click();
  await expect(
    page.getByText("Members and roles", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Recent workspace events", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Workspace role for 10000000-0000-4000-8000-000000000002")
    .selectOption("viewer");
  await page.getByLabel("Confirm", { exact: true }).last().check();
  await page.getByRole("button", { name: "Save role", exact: true }).click();
  await expect(
    page.getByText("Change saved and recorded in the admin audit log.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Plans", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Plan allowances", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("not paid subscriptions", { exact: false }),
  ).toBeVisible();
  await page
    .locator(".a-admin-plan-card")
    .first()
    .getByRole("checkbox")
    .check();
  await page
    .locator(".a-admin-plan-card")
    .first()
    .getByRole("button", { name: "Save plan limits", exact: true })
    .click();
  await expect(
    page.getByText("Change saved and recorded in the admin audit log.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Admin audit", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "admin_set_access", exact: true }),
  ).toBeVisible();
  for (const section of [
    "users",
    "workspaces",
    "plans",
    "campaigns",
    "audit",
  ]) {
    await page.goto(base + "/app/admin?section=" + section);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  }
  await page.goto(base + "/app/admin?section=users");
  await page.screenshot({
    path: "test-results/admin-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/admin-mobile.png",
    fullPage: true,
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 1000 },
    reducedMotion: "reduce",
  });
  const marketing = await context.newPage();
  marketing.on("pageerror", (e) => errors.push(e.message));
  let googleRequests = 0;
  await marketing.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "www.googletagmanager.com") {
      googleRequests++;
      return route.fulfill({
        contentType: "application/javascript",
        body: "/* inert analytics fixture: no external tracking */",
      });
    }
    if (url.origin === base || url.origin === "http://127.0.0.1:3111")
      return route.continue();
    return route.abort();
  });
  await marketing.goto(
    base + "/?email=private%40example.invalid&token=sensitive-token",
  );
  await expect(
    marketing.getByRole("button", { name: "Accept analytics", exact: true }),
  ).toBeVisible();
  expect(googleRequests).toBe(0);
  await marketing
    .getByRole("button", { name: "Only necessary", exact: true })
    .click();
  await marketing.reload();
  expect(googleRequests).toBe(0);
  await marketing
    .getByRole("button", { name: "Analytics preferences", exact: true })
    .click();
  await marketing
    .getByRole("button", { name: "Accept analytics", exact: true })
    .click();
  await expect.poll(() => googleRequests).toBe(1);
  await marketing.route("**/api/waitlist", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: '{"ok":true}',
    }),
  );
  await marketing.locator('a[href="#waitlist"]').first().click();
  await marketing
    .getByLabel("Work email", { exact: true })
    .fill("private@example.invalid");
  await marketing.locator('.waitlist-form input[name="consent"]').check();
  await marketing
    .locator(".waitlist-form")
    .getByRole("button", { name: "Join Waitlist", exact: true })
    .click();
  await expect(
    marketing.getByRole("button", {
      name: /on the list/,
      exact: true,
    }),
  ).toBeVisible();
  const events = await marketing.evaluate(() =>
    (window.dataLayer || []).filter(
      (value) =>
        value &&
        typeof value.event === "string" &&
        value.event.startsWith("actmodo_"),
    ),
  );
  expect(events.some((event) => event.event === "actmodo_generate_lead")).toBe(
    true,
  );
  expect(events.some((event) => event.event === "actmodo_cta_click")).toBe(
    true,
  );
  const commands = await marketing.evaluate(() =>
    (window.dataLayer || [])
      .filter((value) => value && value[0] === "event")
      .map((value) => Array.from(value)),
  );
  expect(commands.filter((value) => value[1] === "generate_lead")).toHaveLength(
    1,
  );
  expect(commands.every((value) => value[2].send_to === "G-9CCP5BRBPP")).toBe(
    true,
  );
  expect(
    JSON.stringify(await marketing.evaluate(() => window.dataLayer)),
  ).not.toMatch(/private%40|private@example|sensitive-token/);
  await marketing.goto(base + "/app/login");
  expect(googleRequests).toBe(1);
  await expect(
    marketing.getByRole("button", {
      name: "Analytics preferences",
      exact: true,
    }),
  ).toHaveCount(0);
  await marketing.goto(base + "/");
  await expect.poll(() => googleRequests).toBe(2);
  await marketing
    .getByRole("button", { name: "Analytics preferences", exact: true })
    .click();
  await marketing
    .getByRole("button", { name: "Only necessary", exact: true })
    .click();
  await expect
    .poll(() =>
      marketing.evaluate(() =>
        localStorage.getItem("actmodo:analytics-consent:v1"),
      ),
    )
    .toBe("denied");
  expect(googleRequests).toBe(2);
  await context.close();
  console.log(
    "PASS: separate platform-admin gate/actions/audit/responsive UI; consent blocks Google before acceptance and on private routes, sanitized events, waitlist success without contact creation, withdrawal. Google scripts were inert local test responses.",
  );
};
