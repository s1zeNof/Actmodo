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
      timezoneId: "Europe/Kyiv",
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
    await page.locator('input[name="completedTaskIds"]').check();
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
      page.getByText(
        "Please agree to share your response with the campaign team.",
        { exact: true },
      ),
    ).toBeVisible();
    await page
      .getByText("Add task notes or evidence (optional)", { exact: true })
      .click();
    await page
      .getByLabel("Notes for: Updated participant step", { exact: true })
      .fill("Test transaction: 0xfixture");
    await page.locator('input[name="consent"]').check();
    await page
      .getByRole("button", {
        name: "Submit participation & feedback",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("heading", { name: "Thank you for participating" }),
    ).toBeVisible();
    await page.goto(
      base + workspace + "/campaigns/40000000-0000-4000-8000-000000000001",
    );
    await expect(
      page.getByText("The flow worked in this local fixture.", { exact: true }),
    ).toBeVisible();
    await page.getByText("Task notes and evidence", { exact: true }).click();
    await expect(
      page.getByText("Test transaction: 0xfixture", { exact: true }),
    ).toBeVisible();
    await page
      .getByLabel("Review status", { exact: true })
      .selectOption("reviewed");
    await page
      .getByRole("button", { name: "Save review", exact: true })
      .click();
    await expect(
      page.getByText("Review status saved.", { exact: true }),
    ).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page
      .getByRole("link", { name: "Export responses as CSV", exact: false })
      .click();
    const download = await downloadPromise;
    const csv = fs.readFileSync(await download.path(), "utf8");
    expect(csv).toContain("The flow worked in this local fixture.");
    expect(csv).toContain("Test transaction: 0xfixture");
    await fetch("http://127.0.0.1:3111/__fixture/seed-responses");
    await page.reload();
    await expect(
      page.getByRole("link", { name: "Next responses", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Next responses", exact: true })
      .click();
    await expect(
      page.getByRole("link", { name: "Previous responses", exact: true }),
    ).toBeVisible();
    await page
      .getByLabel("Filter responses", { exact: true })
      .selectOption("reviewed");
    await page
      .getByRole("button", { name: "Apply filter", exact: true })
      .click();
    await expect(page.locator(".a-submission-item")).toHaveCount(1);
    await page.goto(
      base +
        workspace +
        "/campaigns/40000000-0000-4000-8000-000000000001?status=reviewed&page=999",
    );
    await page.waitForURL((url) => url.searchParams.get("page") === "1");
    await expect(page.locator(".a-submission-item")).toHaveCount(1);
    await page.screenshot({
      path: "test-results/mvp-responses-mobile.png",
      fullPage: true,
    });
    await fetch("http://127.0.0.1:3111/__fixture/large-export");
    const largeExport = await page.request.get(
      base +
        workspace +
        "/campaigns/40000000-0000-4000-8000-000000000001/export",
    );
    expect(largeExport.status()).toBe(200);
    expect(largeExport.headers()["cache-control"]).toContain("no-store");
    const largeCsv = await largeExport.body();
    expect(largeCsv.length).toBeGreaterThan(4.5 * 1024 * 1024);
    expect(largeCsv.toString().match(/Response ID/g)).toHaveLength(1);
    await fetch("http://127.0.0.1:3111/__fixture/role?value=viewer");
    const denied = await page.request.get(
      base +
        workspace +
        "/campaigns/40000000-0000-4000-8000-000000000001/export",
    );
    expect(denied.status()).toBe(403);
    await fetch("http://127.0.0.1:3111/__fixture/role?value=owner");
    await page.goto(base + workspace + "/settings");
    const png = await sharp({
      create: { width: 32, height: 32, channels: 4, background: "#c6f432" },
    })
      .png()
      .toBuffer();
    await expect(page.locator('input[type="file"]')).toBeEnabled();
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
    await fetch("http://127.0.0.1:3111/__fixture/enable-ai");
    await page.goto(base + workspace + "/campaigns");
    const builder = page.getByRole("region", { name: "Campaign Builder" });
    await expect(
      builder.getByRole("heading", { name: "Campaign Builder", exact: true }),
    ).toBeVisible();
    await expect(builder.getByText(/OpenRouter/i)).toHaveCount(0);
    await expect(builder.locator(".a-builder-consent")).toContainText(
      "external AI provider",
    );
    await expect(builder.locator(".a-builder-consent")).toContainText(
      "Participant responses are not included",
    );
    await builder
      .getByLabel("Campaign title", { exact: true })
      .fill("AI fixture campaign");
    const campaignGoal = "Test the synthetic product flow and give feedback";
    await builder
      .getByLabel("Campaign goal", { exact: true })
      .fill(campaignGoal);
    await expect(
      builder.getByText(`${campaignGoal.length} / 500 characters`, {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      builder.getByRole("button", { name: "Generate draft", exact: true }),
    ).toBeDisabled();
    await builder.locator('input[name="consent"]').check();
    await page
      .getByRole("region", { name: "Campaign Builder" })
      .getByRole("button", { name: "Generate draft", exact: true })
      .click();
    await expect(
      page
        .locator(".a-page-title")
        .getByRole("heading", { name: "AI fixture campaign", exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel("Step 2 title", { exact: true })).toHaveValue(
      "Share useful feedback",
    );
    expect(
      (await (await fetch("http://127.0.0.1:3111/__fixture/ai-calls")).json())
        .calls,
    ).toBe(1);
    await require("./audience-smoke.cjs")({ page, base, errors });
    await require("./admin-analytics-smoke.cjs")({
      browser,
      page,
      base,
      errors,
    });
    await require("./operations-smoke.cjs")({ page, base });
    expect(errors).toEqual([]);
    console.log(
      "PASS: 5 templates, live edits, responsive preview, unsaved publish guard, save/publish/participate with consent and task evidence, response review/filter/pagination, CSV streaming >4.5 MB and viewer denial, logo upload/removal, mocked AI generation with consent, 320/390/768/1440, no page errors. Synthetic loopback backend only; zero external AI calls.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
