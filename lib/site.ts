import { createSiteConfig } from "./site-config";

const site = createSiteConfig(process.env.SITE_URL?.trim() || undefined);
export const SITE_URL = site.url;
export const SITE_HOSTNAME = site.hostname;
export const publicUrl = site.publicUrl;
export function isAllowedOrigin(origin: string, requestUrl: string) {
  if (site.allowedOrigins.has(origin)) return true;
  const requestOrigin = new URL(requestUrl);
  // Development and protected Vercel previews use their own exact origin.
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(
    requestOrigin.hostname,
  );
  return (
    (isLocal || process.env.VERCEL_ENV === "preview") &&
    origin === requestOrigin.origin
  );
}
export const IS_PREVIEW = Boolean(
  process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production",
);
