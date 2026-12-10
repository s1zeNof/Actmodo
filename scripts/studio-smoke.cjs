const { chromium, expect } = require("@playwright/test");
const sharp = require("sharp");
const fs = require("node:fs");
const base = "http://127.0.0.1:3110";
const workspace = "/app/w/20000000-0000-4000-8000-000000000001";
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) =>
      [base, "http://127.0.0.1:3111"].includes(
        new URL(route.request().url()).origin,
      )
        ? route.continue()
        : route.abort(),
    );
    const token = [
      Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
        "base64url",
      ),
      Buffer.from(
        JSON.stringify({
          sub: "10000000-0000-4000-8000-000000000001",
          aud: "authenticated",
          role: "authenticated",
          exp: Math.floor(Date.now() / 1000) + 3600,
        }),
      ).toString("base64url"),
      "synthetic",
    ].join(".");
    await page.context().addCookies([
      {
        name: "sb-127-auth-token",
        value:
          "base64-" +
          Buffer.from(
            JSON.stringify({
              access_token: token,
              refresh_token: "local-only",
              token_type: "bearer",
              expires_at: Math.floor(Date.now() / 1000) + 3600,
              user: { id: "10000000-0000-4000-8000-000000000001" },
            }),
          ).toString("base64url"),
        url: base,
      },
    ]);
    await page.goto(base + workspace + "/campaigns");
    await expect(page.getByRole("radio")).toHaveCount(5);
    await page.getByRole("radio", { name: /Testnet exploration/ }).check();
    await expect(
      page.getByRole("radio", { name: /Testnet exploration/ }),
    ).toBeChecked();
    await page.goto(
      base + workspace + "/campaigns/40000000-0000-4000-8000-000000000001",
    );
    await expect(
      page.getByRole("heading", { name: "Live preview", exact: true }),
    ).toBeVisible();
    await page
      .getByLabel("Title", { exact: true })
      .fill("Edited campaign title");
    await expect(page.locator(".a-campaign-preview h1")).toHaveText(
      "Edited campaign title",
    );
    await expect(
      page.getByRole("button", { name: "Publish campaign", exact: true }),
    ).toBeDisabled();
    await page
      .getByLabel("Step 1 title", { exact: true })
      .fill("Updated participant step");
    await expect(page.locator(".a-campaign-preview")).toContainText(
      "Updated participant step",
    );
    await page.getByRole("button", { name: "Mobile", exact: true }).click();
    await expect(page.locator(".a-campaign-preview")).toHaveClass(/mobile/);
    await expect(
      page.locator(".a-campaign-preview input[type=checkbox]"),
    ).toBeDisabled();
    await page
      .getByRole("button", { name: "Save campaign", exact: true })
      .click();
    await expect(
      page.getByText("Campaign changes saved.", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Publish campaign", exact: true }),
    ).toBeEnabled();
    await page
      .getByRole("button", { name: "Publish campaign", exact: true })
      .click();
    await expect(
      page.getByRole("link", { name: /Open public page/ }),
    ).toBeVisible();
    fs.mkdirSync("test-results", { recursive: true });
    await page.screenshot({
      path: "test-results/studio-desktop.png",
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
    await page.screenshot({
      path: "test-results/studio-mobile.png",
      fullPage: true,
    });
    await page.goto(base + "/p/studio-fixture/fixture-campaign");
    await expect(
      page.getByRole("heading", { name: "Edited campaign title", exact: true }),
    ).toBeVisible();
    await page.getByRole("checkbox").check();
    await page
      .getByLabel("What worked, what felt unclear, or what should change?")
      .fill("The flow worked in this local fixture.");
    await page
      .getByRole("button", {
        name: "Submit participation & feedback",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("heading", { name: "Thank you for participating" }),
    ).toBeVisible();
    await page.goto(base + workspace + "/settings");
    const png = await sharp({
      create: { width: 32, height: 32, channels: 4, background: "#c6f432" },
    })
      .png()
      .toBuffer();
    await page.locator('input[type="file"]').setInputFiles({
      name: "fixture.png",
      mimeType: "image/png",
      buffer: png,
    });
    await expect(page.getByAltText("Workspace logo preview")).toBeVisible();
    await page.getByRole("button", { name: "Save logo", exact: true }).click();
    await expect(
      page.getByText("Workspace logo saved.", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Remove logo", exact: true })
      .click();
    await expect(
      page.getByText("Workspace logo removed.", { exact: true }),
    ).toBeVisible();
    expect(errors).toEqual([]);
    console.log(
      "PASS: 5 templates, live edits, responsive preview, unsaved publish guard, save/publish/participate, logo upload/removal, 320/390/768/1440, no page errors. Synthetic loopback backend only.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
