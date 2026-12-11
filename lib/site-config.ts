export const DEFAULT_SITE_URL = "https://www.actmodo.com";
const LEGACY_ORIGINS = [
  "https://actmodo.com",
  "https://actmodo.xyz",
  "https://www.actmodo.xyz",
];

/** One source for SEO, public links and future auth callback construction. */
export function createSiteConfig(value = DEFAULT_SITE_URL) {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    url.port
  )
    throw new Error(
      "SITE_URL must be an HTTPS origin with no path, port, credentials, query or fragment.",
    );
  const origin = url.origin;
  const publicUrl = (path = "/") => {
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\"))
      throw new Error("Public URLs must use a local absolute path.");
    const result = new URL(path, origin);
    if (result.origin !== origin)
      throw new Error("External public URL is not allowed.");
    return result.href;
  };
  return {
    url: origin,
    hostname: url.hostname,
    allowedOrigins: new Set([origin, ...LEGACY_ORIGINS]),
    publicUrl,
  };
}
