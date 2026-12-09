export function applicationConfig(
  env: Record<string, string | undefined> = process.env,
) {
  return {
    enabled: env.APP_ACCESS_MODE === "invite-only",
    configured: Boolean(
      env.SUPABASE_URL && isPublishableKey(env.SUPABASE_PUBLISHABLE_KEY),
    ),
    preview:
      env.APP_PREVIEW_ENABLED === "true" && !env.VERCEL && !env.VERCEL_ENV,
  };
}
export function isPublishableKey(key?: string) {
  if (!key || key.startsWith("sb_secret_")) return false;
  if (key.startsWith("sb_publishable_")) return true;
  try {
    return (
      JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString())
        .role === "anon"
    );
  } catch {
    return false;
  }
}
export function authOrigin(
  siteUrl: string,
  override?: string,
  deployed = false,
) {
  if (!override?.trim()) return siteUrl;
  const url = new URL(override);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/" ||
    (url.protocol !== "https:" &&
      !(local && !deployed && url.protocol === "http:"))
  )
    throw new Error(
      "APP_AUTH_ORIGIN must be a trusted HTTPS origin (HTTP localhost is local-only).",
    );
  return url.origin;
}
