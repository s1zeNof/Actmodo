import { test, expect } from "@playwright/test";
import { SOCIAL_LINKS } from "../components/social-links";

test("official social links use confirmed HTTPS URLs and accessible labels", () => {
  expect(SOCIAL_LINKS.map((item) => [item.id, item.href, item.ariaLabel])).toEqual([
    ["x", "https://x.com/actmodo/", "Actmodo on X"],
    ["telegram", "https://t.me/actmodo", "Actmodo on Telegram"],
    ["instagram", "https://www.instagram.com/actmodo/", "Actmodo on Instagram"],
    ["threads", "https://www.threads.com/@actmodo", "Actmodo on Threads"],
  ]);

  for (const item of SOCIAL_LINKS) {
    const parsed = new URL(item.href);
    expect(parsed.protocol).toBe("https:");
    expect(parsed.pathname.length).toBeGreaterThan(1);
    expect(item.ariaLabel.length).toBeGreaterThan(5);
  }
});
