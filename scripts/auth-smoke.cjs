// Requires a local test app on 3108 configured ONLY with the local fixture on 3109.
const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs");
const base = "http://127.0.0.1:3108";
const boundary = "http://127.0.0.1:3109";
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if ([base, boundary].includes(url.origin)) return route.continue();
      return route.abort();
    });
    await page.goto(base + "/app/login");
    for (const provider of ["Google", "Discord"])
      await expect(
        page.getByRole("button", {
          name: `Continue with ${provider}`,
          exact: true,
        }),
      ).toBeVisible();
    await expect(
      page.getByLabel("Email address", { exact: true }),
    ).toBeVisible();
    fs.mkdirSync("test-results", { recursive: true });
    await page.screenshot({
      path: "test-results/auth-desktop.png",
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
      path: "test-results/auth-mobile.png",
      fullPage: true,
    });
    for (const provider of ["google", "discord"]) {
      await page.goto(base + "/app/login");
      await page
        .getByRole("button", {
          name: `Continue with ${provider === "google" ? "Google" : "Discord"}`,
          exact: true,
        })
        .click();
      await page.waitForURL(
        (url) =>
          url.origin === boundary && url.pathname === "/auth/v1/authorize",
      );
      const url = new URL(page.url());
      expect(url.searchParams.get("provider")).toBe(provider);
      expect(url.searchParams.get("redirect_to")).toBe(base + "/auth/callback");
      expect(url.searchParams.get("code_challenge")).toBeTruthy();
      expect(url.searchParams.get("code_challenge_method")?.toLowerCase()).toBe(
        "s256",
      );
      const cookies = await page.context().cookies(base);
      expect(cookies.some((c) => c.name.endsWith("code-verifier"))).toBe(true);
    }
    await page.goto(
      base +
        "/auth/callback?error=access_denied&error_description=untrusted-details&next=https://evil.example",
    );
    await expect(page).toHaveURL(base + "/app/login?status=cancelled");
    await expect(page.getByText(/Sign-in was cancelled/)).toBeVisible();
    expect(await page.locator("body").textContent()).not.toContain(
      "untrusted-details",
    );
    await page.goto(base + "/app/login");
    await page
      .locator('button[value="google"]')
      .evaluate((e) => (e.value = "github"));
    await page
      .getByRole("button", { name: "Continue with Google", exact: true })
      .click();
    await expect(
      page.locator(".a-social-sign-in").getByRole("status"),
    ).toHaveText("Choose Google or Discord to continue.");
    await page.goto(base + "/app/login");
    await page
      .getByLabel("Email address", { exact: true })
      .fill("browser-auth@example.invalid");
    await page
      .getByRole("button", { name: "Send sign-in link", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: /^Sending/, exact: true }),
    ).toBeDisabled();
    await expect(
      page.locator(".a-login-form .a-form").getByRole("status"),
    ).toContainText("existing invited account");
    expect(errors).toEqual([]);
    console.log(
      "PASS: Google/Discord real server-action redirects with PKCE cookies, strict provider validation, email existing-account request, cancellation, responsive UI and no browser errors. Local fixture only; no real OAuth accounts or email.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
