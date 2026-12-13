import type { CSSProperties } from "react";
import { z } from "zod";

export const THEME_PRESET_IDS = [
  "clean-light",
  "dark-protocol",
  "soft-glass",
  "bold-acid",
  "warm-editorial",
] as const;
export type ThemePresetId = (typeof THEME_PRESET_IDS)[number];

export const FONT_PAIRS = ["space", "inter", "mono", "serif"] as const;
export type FontPair = (typeof FONT_PAIRS)[number];

export const RADIUS_MODES = ["sharp", "rounded", "pill"] as const;
export type RadiusMode = (typeof RADIUS_MODES)[number];

export const SURFACE_STYLES = ["bordered", "elevated", "glass"] as const;
export type SurfaceStyle = (typeof SURFACE_STYLES)[number];

export const BANNER_STYLES = ["none", "gradient", "image"] as const;
export type BannerStyle = (typeof BANNER_STYLES)[number];

export const BANNER_GRADIENTS = [
  "accent-glow",
  "midnight",
  "aurora",
  "sunset",
] as const;
export type BannerGradient = (typeof BANNER_GRADIENTS)[number];

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex color.");

const safeHttpsUrl = z
  .string()
  .trim()
  .max(400)
  .refine(
    (value) => {
      if (!value) return true;
      try {
        const parsed = new URL(value);
        return parsed.protocol === "https:" && !parsed.username && !parsed.password;
      } catch {
        return false;
      }
    },
    { message: "Use a valid https:// URL." },
  );

export const quickLinkSchema = z.object({
  label: z.string().trim().min(1).max(40),
  url: safeHttpsUrl.refine((v) => v.length > 0, "Enter an https:// URL."),
});

export const faqItemSchema = z.object({
  question: z.string().trim().min(2).max(120),
  answer: z.string().trim().min(2).max(400),
});

export const campaignThemeSchema = z.object({
  preset: z.enum(THEME_PRESET_IDS).default("clean-light"),
  accentColor: hexColor.default("#c6f432"),
  backgroundColor: hexColor.default("#f7f9fc"),
  cardColor: hexColor.default("#ffffff"),
  textColor: hexColor.default("#111827"),
  fontPair: z.enum(FONT_PAIRS).default("space"),
  radius: z.enum(RADIUS_MODES).default("rounded"),
  surfaceStyle: z.enum(SURFACE_STYLES).default("bordered"),
  bannerStyle: z.enum(BANNER_STYLES).default("none"),
  bannerImageUrl: safeHttpsUrl.default(""),
  bannerGradient: z.enum(BANNER_GRADIENTS).default("accent-glow"),
  bannerPositionX: z.number().min(0).max(100).default(50),
  bannerPositionY: z.number().min(0).max(100).default(50),
  bannerZoom: z.number().min(50).max(200).default(100),
  eyebrow: z.string().trim().max(40).default(""),
  calloutTitle: z.string().trim().max(80).default(""),
  calloutBody: z.string().trim().max(400).default(""),
  quickLinks: z.array(quickLinkSchema).max(3).default([]),
  faq: z.array(faqItemSchema).max(4).default([]),
  thankYouTitle: z.string().trim().max(80).default(""),
  thankYouMessage: z.string().trim().max(400).default(""),
  thankYouCtaLabel: z.string().trim().max(40).default(""),
  thankYouCtaUrl: safeHttpsUrl.default(""),
});

export type CampaignTheme = z.infer<typeof campaignThemeSchema>;

export type ThemePreset = {
  id: ThemePresetId;
  name: string;
  tagline: string;
  values: Pick<
    CampaignTheme,
    | "preset"
    | "accentColor"
    | "backgroundColor"
    | "cardColor"
    | "textColor"
    | "fontPair"
    | "radius"
    | "surfaceStyle"
    | "bannerStyle"
    | "bannerGradient"
  >;
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "clean-light",
    name: "Clean Light",
    tagline: "Crisp Actmodo default for SaaS & infrastructure",
    values: {
      preset: "clean-light",
      accentColor: "#c6f432",
      backgroundColor: "#f7f9fc",
      cardColor: "#ffffff",
      textColor: "#111827",
      fontPair: "space",
      radius: "rounded",
      surfaceStyle: "bordered",
      bannerStyle: "none",
      bannerGradient: "accent-glow",
    },
  },
  {
    id: "dark-protocol",
    name: "Dark Protocol",
    tagline: "Obsidian dark mode with neon accent for DeFi & L2s",
    values: {
      preset: "dark-protocol",
      accentColor: "#c6f432",
      backgroundColor: "#0b0f17",
      cardColor: "#131a27",
      textColor: "#f1f5f9",
      fontPair: "space",
      radius: "rounded",
      surfaceStyle: "bordered",
      bannerStyle: "gradient",
      bannerGradient: "midnight",
    },
  },
  {
    id: "soft-glass",
    name: "Soft Glass",
    tagline: "Airy gradient surface for wallets, AI & consumer Web3",
    values: {
      preset: "soft-glass",
      accentColor: "#6366f1",
      backgroundColor: "#eef2ff",
      cardColor: "#ffffff",
      textColor: "#0f172a",
      fontPair: "inter",
      radius: "pill",
      surfaceStyle: "glass",
      bannerStyle: "gradient",
      bannerGradient: "aurora",
    },
  },
  {
    id: "bold-acid",
    name: "Bold Acid",
    tagline: "High-contrast brutalist frames for active launches",
    values: {
      preset: "bold-acid",
      accentColor: "#bef264",
      backgroundColor: "#f8fafc",
      cardColor: "#ffffff",
      textColor: "#111827",
      fontPair: "mono",
      radius: "sharp",
      surfaceStyle: "bordered",
      bannerStyle: "gradient",
      bannerGradient: "accent-glow",
    },
  },
  {
    id: "warm-editorial",
    name: "Warm Editorial",
    tagline: "Calm cream paper palette for onboarding & learning",
    values: {
      preset: "warm-editorial",
      accentColor: "#d97706",
      backgroundColor: "#faf6f0",
      cardColor: "#fffdf9",
      textColor: "#1c1917",
      fontPair: "serif",
      radius: "rounded",
      surfaceStyle: "elevated",
      bannerStyle: "gradient",
      bannerGradient: "sunset",
    },
  },
];

export const DEFAULT_CAMPAIGN_THEME: CampaignTheme = campaignThemeSchema.parse(
  THEME_PRESETS[0].values,
);

export function normalizeCampaignTheme(raw: unknown): CampaignTheme {
  if (!raw || typeof raw !== "object") return DEFAULT_CAMPAIGN_THEME;
  const parsed = campaignThemeSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const obj = raw as Record<string, unknown>;
  const presetId = THEME_PRESET_IDS.includes(obj.preset as ThemePresetId)
    ? (obj.preset as ThemePresetId)
    : "clean-light";
  const base =
    THEME_PRESETS.find((p) => p.id === presetId)?.values ??
    THEME_PRESETS[0].values;
  return campaignThemeSchema.parse({
    ...base,
    ...Object.fromEntries(
      Object.entries(obj).filter(([key, value]) => {
        const field = (
          campaignThemeSchema.shape as Record<string, z.ZodTypeAny>
        )[key];
        return field ? field.safeParse(value).success : false;
      }),
    ),
  });
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contrast Guard: picks #111827 or #ffffff for maximum legibility on any color. */
export function contrastInkFor(hex: string): "#111827" | "#ffffff" {
  return relativeLuminance(hex) > 0.36 ? "#111827" : "#ffffff";
}

export function isDarkColor(hex: string): boolean {
  return relativeLuminance(hex) < 0.22;
}

const FONT_HEADING: Record<FontPair, string> = {
  space: "var(--font-space), system-ui, sans-serif",
  inter: "var(--font-inter), system-ui, sans-serif",
  mono: "ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Consolas, monospace",
  serif: "Georgia, 'Times New Roman', serif",
};

const FONT_BODY: Record<FontPair, string> = {
  space: "var(--font-inter), system-ui, sans-serif",
  inter: "var(--font-inter), system-ui, sans-serif",
  mono: "var(--font-inter), system-ui, sans-serif",
  serif: "var(--font-inter), system-ui, sans-serif",
};

const RADIUS_CARD: Record<RadiusMode, string> = {
  sharp: "4px",
  rounded: "14px",
  pill: "22px",
};

const RADIUS_BUTTON: Record<RadiusMode, string> = {
  sharp: "4px",
  rounded: "10px",
  pill: "999px",
};

export function bannerGradientCss(
  gradient: BannerGradient,
  accent: string,
  dark: boolean,
): string {
  switch (gradient) {
    case "midnight":
      return `linear-gradient(135deg, #0f172a 0%, #1e293b 55%, ${accent}55 100%)`;
    case "aurora":
      return `linear-gradient(135deg, ${accent}44 0%, #38bdf844 50%, #34d39944 100%)`;
    case "sunset":
      return `linear-gradient(135deg, #f59e0b44 0%, #fb718544 55%, ${accent}55 100%)`;
    default:
      return dark
        ? `linear-gradient(135deg, ${accent}33 0%, #1e293b 65%, #0f172a 100%)`
        : `linear-gradient(135deg, ${accent}66 0%, #e2f5b8 55%, #f1f5f9 100%)`;
  }
}

export function campaignThemeStyle(theme: CampaignTheme): CSSProperties {
  const darkBg = isDarkColor(theme.backgroundColor);
  const darkCard = isDarkColor(theme.cardColor);
  const accentInk = contrastInkFor(theme.accentColor);
  const cardText =
    darkCard && relativeLuminance(theme.textColor) < 0.25
      ? "#f1f5f9"
      : !darkCard && relativeLuminance(theme.textColor) > 0.75
        ? "#111827"
        : theme.textColor;
  const mutedText = darkCard ? "#b8c4d6" : "#5b6472";
  const line =
    theme.preset === "bold-acid"
      ? darkCard
        ? "#e2e8f0"
        : "#111827"
      : darkCard
        ? "#263245"
        : "#e5eaf0";
  const inputBg = darkCard ? "#0f172a" : "#fbfcfa";
  const cardBg =
    theme.surfaceStyle === "glass"
      ? darkCard
        ? `${theme.cardColor}cc`
        : `${theme.cardColor}d9`
      : theme.cardColor;
  const shadow =
    theme.surfaceStyle === "elevated"
      ? darkBg
        ? "0 14px 34px #00000055"
        : "0 12px 30px #0f172a12"
      : theme.preset === "bold-acid"
        ? `4px 4px 0 ${darkBg ? "#f1f5f9" : "#111827"}`
        : "none";

  return {
    "--p-bg": theme.backgroundColor,
    "--p-card": cardBg,
    "--p-ink": cardText,
    "--p-muted": mutedText,
    "--p-line": line,
    "--p-lime": theme.accentColor,
    "--p-accent-ink": accentInk,
    "--p-input-bg": inputBg,
    "--p-font-heading": FONT_HEADING[theme.fontPair],
    "--p-font-body": FONT_BODY[theme.fontPair],
    "--p-radius-card": RADIUS_CARD[theme.radius],
    "--p-radius-btn": RADIUS_BUTTON[theme.radius],
    "--p-card-shadow": shadow,
    "--p-header-bg": darkBg ? `${theme.backgroundColor}e6` : "#ffffffe8",
    "--p-banner-bg": bannerGradientCss(
      theme.bannerGradient,
      theme.accentColor,
      darkBg,
    ),
  } as CSSProperties;
}
