const { expect } = require("@playwright/test");
module.exports = async ({ page, base }) => {
  const root = base + "/app/w/20000000-0000-4000-8000-000000000001";
  await page.goto(root + "/audience");
  await expect(
    page.getByRole("heading", { name: "Audience", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search name or contact").fill("no-match");
  await page
    .getByRole("button", { name: "Apply filters", exact: true })
    .click();
  await expect(
    page.getByText("No matching contact groups.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Reset", exact: true }).click();
  await page
    .getByRole("link", { name: "Audience fixture tester", exact: true })
    .click();
  await page
    .getByLabel("Internal note", { exact: true })
    .fill("Prioritize beta feedback");
  await page.getByLabel("Tags", { exact: true }).fill("pilot, priority");
  await page
    .getByRole("button", { name: "Save audience note", exact: true })
    .click();
  await expect(
    page.getByText("Audience note and tags saved.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Internal note", { exact: true })).toHaveValue(
    "Prioritize beta feedback",
  );
  await page.getByRole("link", { name: "Next", exact: true }).click();
  await expect(page.locator(".a-audience-entry")).toHaveCount(3);
  await page
    .getByRole("link", { name: "Back to audience", exact: true })
    .click();
  await page.getByLabel("Tag", { exact: true }).selectOption("pilot");
  await page.getByLabel("Segment", { exact: true }).selectOption("followup");
  await page
    .getByRole("button", { name: "Apply filters", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Audience fixture tester", exact: true }),
  ).toBeVisible();
  await fetch("http://127.0.0.1:3111/__fixture/role?value=viewer");
  await page.goto(root + "/audience/" + "a".repeat(32));
  await expect(
    page.getByText("Your viewer role is read-only.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save audience note", exact: true }),
  ).toHaveCount(0);
  await fetch("http://127.0.0.1:3111/__fixture/role?value=owner");
  for (const route of [
    "/audience",
    "/audience/" + "a".repeat(32),
    "/insights",
  ]) {
    await page.goto(root + route);
    await expect(page.locator(".a-audience")).toBeVisible();
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth + 1,
        ),
      ).toBe(true);
    }
  }
  await expect(
    page.getByRole("heading", { name: "Campaign insights", exact: true }),
  ).toBeVisible();
  await page.getByText("View daily counts (UTC)", { exact: true }).click();
  await expect(
    page.getByRole("table", {
      name: "Submitted responses per day",
      exact: true,
    }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/insights-desktop.png",
    fullPage: true,
  });
  await page.goto(root + "/audience");
  await expect(
    page.getByRole("heading", { name: "Audience", exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 900 });
  await page.screenshot({
    path: "test-results/audience-mobile.png",
    fullPage: true,
  });
  await fetch("http://127.0.0.1:3111/__fixture/audience?unavailable=true");
  await page.reload();
  await expect(
    page.getByRole("heading", {
      name: "Audience is not available yet",
      exact: true,
    }),
  ).toBeVisible();
  await fetch("http://127.0.0.1:3111/__fixture/audience?unavailable=false");
  console.log(
    "PASS: audience search/filter, note/tag persistence, history pagination, viewer read-only, insights daily table, setup failure and responsive layouts. Synthetic loopback data only.",
  );
};
