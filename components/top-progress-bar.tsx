"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function TopProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() || ""}`;

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const activeRef = useRef(false);
  const trickleRef = useRef<number | null>(null);
  const hideRef = useRef<number | null>(null);
  const safetyRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (trickleRef.current) {
      window.clearInterval(trickleRef.current);
      trickleRef.current = null;
    }
    if (hideRef.current) {
      window.clearTimeout(hideRef.current);
      hideRef.current = null;
    }
    if (safetyRef.current) {
      window.clearTimeout(safetyRef.current);
      safetyRef.current = null;
    }
  };

  const start = () => {
    if (activeRef.current) return;
    clearTimers();
    activeRef.current = true;
    setVisible(true);
    setProgress(16);
    trickleRef.current = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 88) return prev;
        const step = Math.max(1.5, (90 - prev) * 0.14);
        return Math.min(88, prev + step);
      });
    }, 180);
    safetyRef.current = window.setTimeout(() => {
      finish();
    }, 12000);
  };

  const finish = () => {
    if (!activeRef.current) return;
    clearTimers();
    activeRef.current = false;
    setProgress(100);
    hideRef.current = window.setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 240);
  };

  // Complete bar whenever the Next.js route actually finishes navigating
  useEffect(() => {
    finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const anchor = (e.target as HTMLElement | null)?.closest("a[href]");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        anchor.hasAttribute("download") ||
        anchor.getAttribute("target") === "_blank"
      ) {
        return;
      }
      try {
        const nextUrl = new URL(href, window.location.href);
        const curUrl = new URL(window.location.href);
        if (nextUrl.origin !== curUrl.origin) return;
        if (
          nextUrl.pathname === curUrl.pathname &&
          nextUrl.search === curUrl.search
        ) {
          return;
        }
        start();
      } catch {
        /* Ignore malformed href */
      }
    };

    const onCustomStart = () => start();
    const onCustomDone = () => finish();

    // Track real pending Server Actions / forms via aria-busy="true"
    let wasFormBusy = false;
    const formWatcher = new MutationObserver(() => {
      const busyNow = Boolean(
        document.querySelector('form[aria-busy="true"], [data-loading="true"]'),
      );
      if (busyNow) {
        wasFormBusy = true;
        start();
      } else if (wasFormBusy) {
        wasFormBusy = false;
        finish();
      }
    });
    formWatcher.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-busy", "data-loading"],
    });

    document.addEventListener("click", onClick, true);
    window.addEventListener("actmodo:nav-start", onCustomStart);
    window.addEventListener("actmodo:nav-done", onCustomDone);

    return () => {
      clearTimers();
      formWatcher.disconnect();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("actmodo:nav-start", onCustomStart);
      window.removeEventListener("actmodo:nav-done", onCustomDone);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible) return null;

  return (
    <div className="top-progress" aria-hidden="true">
      <div
        className="top-progress-bar"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
