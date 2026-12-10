"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { analyticsPage, trafficChannel } from "../lib/analytics/config";
import {
  analyticsEvent,
  CONSENT_KEY,
  setAnalyticsActive,
} from "../lib/analytics/client";
import "./analytics.css";
const denied = {
  analytics_storage: "denied",
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
};
function clearGoogleCookies() {
  for (const pair of document.cookie.split(";")) {
    const name = pair.split("=")[0].trim();
    if (!/^(_ga($|_)|_gid$|_gat($|_))/.test(name)) continue;
    document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
    const parts = location.hostname.split(".");
    for (let i = 0; i < parts.length - 1; i++)
      document.cookie = `${name}=; Max-Age=0; path=/; domain=.${parts.slice(i).join(".")}; SameSite=Lax`;
  }
}
export function Analytics({
  gtmId,
  measurementId,
  origin,
}: {
  gtmId: string;
  measurementId: string;
  origin: string;
}) {
  const path = usePathname();
  const page = analyticsPage(path || "", origin);
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    if (!analyticsPage(path || "", origin)) {
      setEnabled(false);
      return;
    }
    const controller = new AbortController();
    fetch("/api/analytics", { cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!controller.signal.aborted) setEnabled(data?.enabled === true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setEnabled(false);
      });
    return () => controller.abort();
  }, [path, origin]);
  const [choice, setChoice] = useState<"granted" | "denied" | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONSENT_KEY);
      if (saved === "granted" || saved === "denied") setChoice(saved);
    } catch {}
    setReady(true);
  }, []);
  const choose = (next: "granted" | "denied") => {
    try {
      localStorage.setItem(CONSENT_KEY, next);
    } catch {}
    setChoice(next);
    setOpen(false);
    setAnalyticsActive(false, origin);
    if (next === "denied") {
      window.gtag?.("consent", "update", denied);
      clearGoogleCookies();
      if (document.getElementById("actmodo-gtm")) window.location.reload();
    }
  };
  useEffect(() => {
    setAnalyticsActive(false, origin);
    if (!enabled || !page || choice !== "granted") {
      if (!page && document.getElementById("actmodo-gtm")) {
        window.gtag?.("consent", "update", denied);
        window.location.replace(window.location.href);
      }
      return;
    }
    window.dataLayer = window.dataLayer || [];
    const channel = trafficChannel(window.location.search, document.referrer);
    if (!window.gtag)
      window.gtag = function () {
        window.dataLayer!.push(arguments);
      };
    if (!document.getElementById("actmodo-gtm")) {
      window.gtag("consent", "default", denied);
      window.gtag("set", {
        ...page,
        page_referrer: "",
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        ads_data_redaction: true,
      });
      window.gtag("consent", "update", {
        ...denied,
        analytics_storage: "granted",
      });
      window.gtag("js", new Date());
      window.gtag("config", measurementId, {
        send_page_view: false,
        ...page,
        page_referrer: "",
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      });
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      const script = document.createElement("script");
      script.id = "actmodo-gtm";
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.src = `https://www.googletagmanager.com/gtm.js?id=${gtmId}`;
      document.head.appendChild(script);
    }
    setAnalyticsActive(true, origin);
    analyticsEvent("page_view", { channel });
    const seen = new Set<number>(),
      sections = new Set<string>();
    const section = (element: Element) =>
      element.closest("section[id]")?.id ||
      (element.closest("header")
        ? "header"
        : element.closest("footer")
          ? "footer"
          : "hero");
    const click = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const link = target.closest("a");
      if (link) {
        const href = link.getAttribute("href") || "";
        if (href.startsWith("/app") || href.startsWith("/auth")) {
          event.preventDefault();
          event.stopPropagation();
          window.location.assign(href);
          return;
        }
        if (href === "#waitlist")
          analyticsEvent("cta_click", { section: section(link) });
        else if (href.startsWith("#"))
          analyticsEvent("navigation_click", { section: href.slice(1) });
        else if (href.startsWith("mailto:"))
          analyticsEvent("contact_click", { section: section(link) });
      }
      const tab = target.closest('[role="tab"]');
      if (tab)
        analyticsEvent("audience_select", {
          section: "use-cases",
          item_index: Number(tab.id.split("-").at(-1)),
        });
    };
    const toggle = (event: Event) => {
      if (
        event.target instanceof HTMLDetailsElement &&
        event.target.open &&
        event.target.closest("#faq")
      )
        analyticsEvent("faq_open", {
          section: "faq",
          item_index: [...document.querySelectorAll("#faq details")].indexOf(
            event.target,
          ),
        });
    };
    const scroll = () => {
      const height = document.documentElement.scrollHeight - innerHeight;
      if (height <= 0) return;
      const progress = (100 * scrollY) / height;
      for (const percent of [25, 50, 75, 90])
        if (progress >= percent && !seen.has(percent)) {
          seen.add(percent);
          analyticsEvent("scroll", { percent });
        }
    };
    let formStarted = false;
    const focus = (event: FocusEvent) => {
      if (
        !formStarted &&
        event.target instanceof HTMLInputElement &&
        event.target.type === "email" &&
        event.target.closest(".waitlist-form")
      ) {
        formStarted = true;
        analyticsEvent("form_start", { section: "waitlist" });
      }
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting && !sections.has(entry.target.id)) {
            sections.add(entry.target.id);
            analyticsEvent("section_view", { section: entry.target.id });
          }
      },
      { threshold: 0.3 },
    );
    for (const element of document.querySelectorAll("section[id]"))
      observer.observe(element);
    document.addEventListener("click", click, true);
    document.addEventListener("toggle", toggle, true);
    document.addEventListener("focusin", focus);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      setAnalyticsActive(false, origin);
      observer.disconnect();
      document.removeEventListener("click", click, true);
      document.removeEventListener("toggle", toggle, true);
      document.removeEventListener("focusin", focus);
      window.removeEventListener("scroll", scroll);
    };
    // Page descriptors are derived only from the pathname; raw query/hash never enter payloads.
  }, [enabled, path, choice, origin, gtmId, measurementId]);
  if (!enabled || !page || !ready) return null;
  return (
    <>
      {(choice === null || open) && (
        <aside className="analytics-consent" aria-label="Analytics preferences">
          <strong>Help us understand what works.</strong>
          <p>
            Optional Google Analytics measures page views and interactions. We
            do not include form values or project content in our events. Your
            choice does not affect access.
          </p>
          <div>
            <button type="button" onClick={() => choose("denied")}>
              Only necessary
            </button>
            <button type="button" onClick={() => choose("granted")}>
              Accept analytics
            </button>
          </div>
          {choice !== null && (
            <button
              className="analytics-close"
              type="button"
              onClick={() => setOpen(false)}
            >
              Close preferences
            </button>
          )}
        </aside>
      )}
      <button
        className="analytics-preferences"
        type="button"
        onClick={() => setOpen(true)}
      >
        Analytics preferences
      </button>
    </>
  );
}
