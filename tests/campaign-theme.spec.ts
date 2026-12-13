import { test, expect } from "@playwright/test";
import {
  THEME_PRESETS,
  campaignThemeSchema,
  campaignThemeStyle,
  contrastInkFor,
  normalizeCampaignTheme,
} from "../lib/application/campaign-theme";

test("all 5 Web3 theme presets are valid and produce CSS variables", () => {
  expect(THEME_PRESETS).toHaveLength(5);
  for (const preset of THEME_PRESETS) {
    const parsed = campaignThemeSchema.parse(preset.values);
    const style = campaignThemeStyle(parsed) as Record<string, string>;
    expect(style["--p-bg"]).toBe(preset.values.backgroundColor);
    expect(style["--p-lime"]).toBe(preset.values.accentColor);
    expect(["#111827", "#ffffff"]).toContain(style["--p-accent-ink"]);
  }
});

test("Contrast Guard chooses legible ink for light and dark accents", () => {
  expect(contrastInkFor("#c6f432")).toBe("#111827");
  expect(contrastInkFor("#ffffff")).toBe("#111827");
  expect(contrastInkFor("#0b0f17")).toBe("#ffffff");
  expect(contrastInkFor("#6366f1")).toBe("#ffffff");
});

test("campaign theme schema rejects unsafe URLs, invalid hex colors and oversized blocks", () => {
  for (const bad of [
    { accentColor: "red; background:url(javascript:alert(1))" },
    { bannerImageUrl: "javascript:alert(1)" },
    { bannerImageUrl: "http://insecure.example/banner.png" },
    { bannerImageUrl: "data:image/svg+xml,<svg/>" },
    { thankYouCtaUrl: "javascript:void(0)" },
    { quickLinks: [{ label: "Bad", url: "http://evil.example" }] },
    {
      quickLinks: [
        { label: "1", url: "https://a.example" },
        { label: "2", url: "https://b.example" },
        { label: "3", url: "https://c.example" },
        { label: "4", url: "https://d.example" },
      ],
    },
  ]) {
    expect(campaignThemeSchema.safeParse(bad).success).toBe(false);
  }
});

test("normalizeCampaignTheme recovers safely from malformed stored JSON", () => {
  const recovered = normalizeCampaignTheme({
    preset: "dark-protocol",
    accentColor: "not-a-color",
    bannerImageUrl: "javascript:alert(1)",
    eyebrow: "Testnet",
  });
  expect(recovered.preset).toBe("dark-protocol");
  expect(recovered.accentColor).toBe("#c6f432");
  expect(recovered.bannerImageUrl).toBe("");
  expect(recovered.eyebrow).toBe("Testnet");
});
