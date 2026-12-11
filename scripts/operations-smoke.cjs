const { expect } = require("@playwright/test");
module.exports = async ({ page, base }) => {
  const root =
    base +
    "/app/w/20000000-0000-4000-8000-000000000001/campaigns/40000000-0000-4000-8000-000000000001";
  const open = async () => {
    await page.goto(root);
    await page
      .getByText("Schedule and response controls", { exact: true })
      .click();
  };
  const save = async () => {
    await page
      .getByLabel(
        "I reviewed these intake changes and their immediate public effect.",
        { exact: true },
      )
      .check();
    await page
      .getByRole("button", { name: "Save intake settings", exact: true })
      .click();
    await expect(
      page.getByText("Campaign intake settings saved.", { exact: true }),
    ).toBeVisible();
  };
  await open();
  await page
    .getByLabel("Starts at (UTC)", { exact: true })
    .fill("2099-12-11T12:00:43");
  await page.getByLabel("Response limit", { exact: true }).fill("5000");
  await save();
  const publicPath = (
    await (
      await fetch("http://127.0.0.1:3111/__fixture/operations-public")
    ).json()
  ).path;
  await page.goto(base + publicPath);
  await expect(page.locator(".p-form")).toHaveCount(0);
  await open();
  await page.getByLabel("Starts at (UTC)", { exact: true }).fill("");
  await page
    .getByRole("combobox", { name: "Response intake", exact: true })
    .selectOption("on");
  await save();
  await page.goto(base + publicPath);
  await expect(
    page.getByRole("heading", { name: "Responses are closed", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("The team has paused new responses.", { exact: false }),
  ).toBeVisible();
  await open();
  await page
    .getByRole("combobox", { name: "Response intake", exact: true })
    .selectOption("off");
  await page
    .getByLabel("Ends at (UTC)", { exact: true })
    .fill("2000-01-01T00:00:00");
  await save();
  await page.goto(base + publicPath);
  await expect(
    page.getByText("This campaign has ended.", { exact: false }),
  ).toBeVisible();
  await open();
  await page.getByLabel("Ends at (UTC)", { exact: true }).fill("");
  await page.getByLabel("Response limit", { exact: true }).fill("1");
  await save();
  await page.goto(base + publicPath);
  await expect(
    page.getByText("This campaign has reached its response limit.", {
      exact: true,
    }),
  ).toBeVisible();
  await open();
  await page.getByLabel("Response limit", { exact: true }).fill("5000");
  await save();
  await fetch("http://127.0.0.1:3111/__fixture/role?value=viewer");
  await open();
  await expect(
    page.getByRole("button", { name: "Save intake settings", exact: true }),
  ).toHaveCount(0);
  await fetch("http://127.0.0.1:3111/__fixture/role?value=owner");
  await page.goto(root);
  await page.getByText("Saved draft launch checklist", { exact: true }).click();
  await expect(
    page.getByText("At least one saved task", { exact: false }),
  ).toBeVisible();
  await page
    .getByText("Schedule and response controls", { exact: true })
    .click();
  await page.getByText("Duplicate saved campaign", { exact: true }).click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
  }
  await page.screenshot({
    path: "test-results/campaign-operations-desktop.png",
    fullPage: true,
  });
  await page
    .getByLabel("Copy title", { exact: true })
    .fill("Independent campaign copy");
  await page
    .getByLabel("Copy handle", { exact: true })
    .fill("independent-copy");
  await page
    .getByLabel("I confirm copying the last saved draft.", { exact: true })
    .check();
  await page
    .getByRole("button", { name: "Create campaign copy", exact: true })
    .click();
  await expect(page).toHaveURL(/40000000-0000-4000-8000-000000000002$/);
  await expect(
    page
      .getByRole("heading", {
        name: "Independent campaign copy",
        exact: true,
      })
      .first(),
  ).toBeVisible();
  console.log(
    "PASS: UTC intake settings, future visibility, paused/ended/full public states, viewer denial, checklist, draft copy redirect and responsive controls. Synthetic loopback data only.",
  );
};
