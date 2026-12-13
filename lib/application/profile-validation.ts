import { z } from "zod";

export const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "actmodo",
  "support",
  "help",
  "system",
  "root",
  "api",
  "app",
  "login",
  "logout",
  "signup",
  "register",
  "profile",
  "settings",
  "workspace",
  "workspaces",
  "campaigns",
  "preview",
  "onboarding",
  "invitations",
]);

export const PROFILE_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "uk", label: "Українська (Ukrainian)" },
  { code: "es", label: "Español (Spanish)" },
  { code: "de", label: "Deutsch (German)" },
  { code: "fr", label: "Français (French)" },
  { code: "pt", label: "Português (Portuguese)" },
  { code: "pl", label: "Polski (Polish)" },
  { code: "tr", label: "Türkçe (Turkish)" },
  { code: "ja", label: "日本語 (Japanese)" },
  { code: "ko", label: "한국어 (Korean)" },
  { code: "zh", label: "中文 (Chinese)" },
] as const;

export const PROFILE_LANGUAGE_CODES = [
  "en",
  "uk",
  "es",
  "de",
  "fr",
  "pt",
  "pl",
  "tr",
  "ja",
  "ko",
  "zh",
] as const;

export type ProfileLanguageCode = (typeof PROFILE_LANGUAGE_CODES)[number];

export const PROFILE_INTERESTS = [
  { key: "defi", label: "DeFi" },
  { key: "testnets", label: "Testnets" },
  { key: "trading", label: "Trading" },
  { key: "solana", label: "Solana" },
  { key: "evm", label: "EVM / L2" },
  { key: "ai", label: "AI × Web3" },
  { key: "product_testing", label: "Product Testing" },
  { key: "security", label: "Security & Audits" },
  { key: "nft_gaming", label: "NFT & Gaming" },
  { key: "community", label: "Community" },
  { key: "infrastructure", label: "Infrastructure" },
  { key: "developer", label: "Developer" },
] as const;

export const PROFILE_INTEREST_KEYS = [
  "defi",
  "testnets",
  "trading",
  "solana",
  "evm",
  "ai",
  "product_testing",
  "security",
  "nft_gaming",
  "community",
  "infrastructure",
  "developer",
] as const;

export type ProfileInterestKey = (typeof PROFILE_INTEREST_KEYS)[number];

export const COMMON_TIMEZONES = [
  "UTC",
  "Europe/Kyiv",
  "Europe/Warsaw",
  "Europe/Berlin",
  "Europe/London",
  "Europe/Paris",
  "Europe/Lisbon",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Sydney",
] as const;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine(
    (v) => v === "" || /^[a-z0-9][a-z0-9_-]{2,29}$/.test(v),
    "Username must be 3–30 lowercase letters, numbers, hyphens or underscores.",
  )
  .refine(
    (v) => v === "" || !RESERVED_USERNAMES.has(v),
    "This username is reserved. Please choose another.",
  );

export const profileUpdateSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Display name is required.")
    .max(80, "Display name must be 80 characters or fewer."),
  username: usernameSchema,
  bio: z
    .string()
    .trim()
    .max(280, "Bio must be 280 characters or fewer."),
  language: z.enum(PROFILE_LANGUAGE_CODES),
  timezone: z
    .string()
    .trim()
    .min(1, "Choose a timezone.")
    .max(64, "Timezone identifier is too long.")
    .refine((tz) => {
      try {
        Intl.DateTimeFormat(undefined, { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, "Choose a valid IANA timezone."),
  interests: z
    .array(z.enum(PROFILE_INTEREST_KEYS))
    .max(8, "Select up to 8 interests.")
    .default([]),
});

export const emailChangeSchema = z.object({
  email: z.email("Enter a valid email address.").max(254),
});

export const passwordChangeSchema = z
  .object({
    password: z
      .string()
      .min(10, "Password must be at least 10 characters.")
      .max(128, "Password must be 128 characters or fewer."),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });
