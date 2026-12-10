export const GTM_ID = "GTM-5J853CM3";
export const GA4_ID = "G-9CCP5BRBPP";
export function analyticsConfig(
  env: Record<string, string | undefined> = process.env,
) {
  return {
    enabled:
      env.ANALYTICS_ENABLED === "true" &&
      (!env.VERCEL_ENV || env.VERCEL_ENV === "production"),
    gtmId: GTM_ID,
    measurementId: GA4_ID,
  };
}
export function analyticsPage(path: string, origin: string) {
  const pathname = path.split(/[?#]/)[0];
  if (pathname === "/")
    return {
      page_type: "landing",
      page_path: "/",
      page_location: `${origin}/`,
      page_title: "Actmodo",
    };
  if (/^\/p\/[a-z0-9-]{2,48}\/[a-z0-9-]{2,48}\/?$/.test(pathname))
    return {
      page_type: "campaign",
      page_path: "/p/[workspace]/[campaign]",
      page_location: `${origin}/p/campaign`,
      page_title: "Actmodo campaign",
    };
  return null;
}
export const EVENT_NAMES = [
  "page_view",
  "navigation_click",
  "cta_click",
  "contact_click",
  "section_view",
  "scroll",
  "faq_open",
  "audience_select",
  "form_start",
  "generate_lead",
  "waitlist_error",
  "campaign_response_submit",
] as const;
export type AnalyticsEvent = (typeof EVENT_NAMES)[number];
export function trafficChannel(search: string, referrer: string) {
  const known: Record<string, string> = {
    x: "x",
    twitter: "x",
    telegram: "telegram",
    tg: "telegram",
    instagram: "instagram",
    ig: "instagram",
    google: "google",
    newsletter: "newsletter",
    email: "newsletter",
  };
  const source = new URLSearchParams(search).get("utm_source");
  if (source) return known[source.toLowerCase()] || "other";
  if (!referrer) return "direct";
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    if (["x.com", "t.co", "twitter.com"].includes(host)) return "x";
    if (["t.me", "telegram.org"].includes(host)) return "telegram";
    if (host === "instagram.com") return "instagram";
    if (/(^|\.)google\.[a-z.]+$/.test(host)) return "google";
  } catch {}
  return "other";
}
export function analyticsDetails(input: Record<string, unknown>) {
  const output: Record<string, string | number> = {};
  if (
    [
      "x",
      "telegram",
      "instagram",
      "google",
      "newsletter",
      "direct",
      "other",
    ].includes(String(input.channel))
  )
    output.channel = String(input.channel);
  if (
    [
      "hero",
      "features",
      "how-it-works",
      "use-cases",
      "pricing",
      "faq",
      "waitlist",
      "header",
      "footer",
      "campaign",
    ].includes(String(input.section))
  )
    output.section = String(input.section);
  if ([25, 50, 75, 90].includes(Number(input.percent)))
    output.percent = Number(input.percent);
  if (
    Number.isInteger(input.item_index) &&
    Number(input.item_index) >= 0 &&
    Number(input.item_index) < 20
  )
    output.item_index = Number(input.item_index);
  return output;
}
