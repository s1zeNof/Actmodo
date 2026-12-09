import { test, expect } from "@playwright/test";
import { createSiteConfig, DEFAULT_SITE_URL } from "../lib/site-config";
import { isAllowedOrigin } from "../lib/site";
import { CONTACT_EMAIL } from "../lib/brand";

test("current canonical follows the live www domain; com is not enabled", () => {
  const config = createSiteConfig();
  expect(config.url).toBe("https://www.actmodo.xyz");
  expect(config.allowedOrigins.has("https://actmodo.com")).toBe(false);
  expect(config.allowedOrigins.has("https://www.actmodo.xyz")).toBe(true);
  expect(config.allowedOrigins.has("https://actmodo.xyz")).toBe(true);
});
test("one URL change migrates public links, source and origin without changing email", () => {
  const config = createSiteConfig("https://actmodo.com/");
  expect(config.url).toBe("https://actmodo.com");
  expect(config.publicUrl("/sitemap.xml")).toBe(
    "https://actmodo.com/sitemap.xml",
  );
  expect(config.publicUrl("/#waitlist")).toBe("https://actmodo.com/#waitlist");
  expect(config.publicUrl("/auth/callback")).toBe(
    "https://actmodo.com/auth/callback",
  );
  expect(config.allowedOrigins.has("https://actmodo.com")).toBe(true);
  expect(config.allowedOrigins.has(DEFAULT_SITE_URL)).toBe(true);
  expect(CONTACT_EMAIL).toBe("hello@actmodo.xyz");
});
for (const value of [
  "http://actmodo.com",
  "https://actmodo.com/path",
  "https://user:pass@actmodo.com",
  "https://actmodo.com?x=1",
  "https://actmodo.com#hash",
  "https://actmodo.com:3000",
  "not-a-url",
]) {
  test(`rejects unsafe site URL ${value}`, () =>
    expect(() => createSiteConfig(value)).toThrow());
}
for (const path of [
  "//evil.example",
  "https://evil.example",
  "/\\evil.example",
]) {
  test(`public links reject external redirects ${path}`, () =>
    expect(() => createSiteConfig().publicUrl(path)).toThrow());
}
test("origin validation accepts deployed xyz aliases and exact localhost", () => {
  expect(
    isAllowedOrigin("https://actmodo.com", "https://actmodo.com/api/waitlist"),
  ).toBe(false);
  expect(
    isAllowedOrigin(
      "https://www.actmodo.xyz",
      "https://actmodo.xyz/api/waitlist",
    ),
  ).toBe(true);
  expect(
    isAllowedOrigin(
      "http://localhost:3000",
      "http://localhost:3000/api/waitlist",
    ),
  ).toBe(true);
  expect(
    isAllowedOrigin(
      "http://localhost:4000",
      "http://localhost:3000/api/waitlist",
    ),
  ).toBe(false);
  expect(
    isAllowedOrigin(
      "https://evil.example",
      "https://evil.example/api/waitlist",
    ),
  ).toBe(false);
  expect(
    isAllowedOrigin(
      "https://actmodo.xyz.evil.example",
      "https://actmodo.xyz/api/waitlist",
    ),
  ).toBe(false);
});
