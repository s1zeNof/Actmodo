"use client";
import {
  analyticsPage,
  analyticsDetails,
  EVENT_NAMES,
  GA4_ID,
  type AnalyticsEvent,
} from "./config";
export const CONSENT_KEY = "actmodo:analytics-consent:v1";
let active = false;
let siteOrigin = "";
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}
export function setAnalyticsActive(value: boolean, origin: string) {
  active = value;
  siteOrigin = origin;
}
export function analyticsEvent(
  event: AnalyticsEvent,
  details: Record<string, unknown> = {},
) {
  if (typeof window === "undefined" || !active || !EVENT_NAMES.includes(event))
    return;
  const page = analyticsPage(window.location.pathname, siteOrigin);
  if (!page) return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: `actmodo_${event}`,
    analytics_event_name: event,
    section: null,
    percent: null,
    item_index: null,
    channel: null,
    ...page,
    ...analyticsDetails(details),
  });
  window.gtag?.("event", event, {
    send_to: GA4_ID,
    ...page,
    page_referrer: "",
    ...analyticsDetails(details),
  });
}
