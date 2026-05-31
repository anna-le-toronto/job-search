"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import posthog from "posthog-js";

const APP_SLUG = "job-search-app";
const ANALYTICS_URL = "https://app-analytics-mxf.vercel.app";

function initOnce() {
  if (typeof window === "undefined") return;
  if ((posthog as unknown as { __initialized?: boolean }).__initialized) return;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key) return;
  posthog.init(key, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
    capture_pageview: false,
    capture_pageleave: true,
    autocapture: true,
    person_profiles: "identified_only",
  });
  posthog.register({ app_slug: APP_SLUG });
  (posthog as unknown as { __initialized?: boolean }).__initialized = true;
}

function trackDirect(path: string) {
  // Direct POST to app-analytics-mxf. Fire-and-forget, never throws.
  try {
    fetch(`${ANALYTICS_URL}/api/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        app_slug: APP_SLUG,
        event_name: "page_viewed",
        event_type: "usage",
        metadata: { path },
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

export default function PostHogProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    initOnce();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const qs = searchParams?.toString();
    const url = qs ? `${pathname}?${qs}` : pathname;
    if (process.env.NEXT_PUBLIC_POSTHOG_KEY) {
      posthog.capture("$pageview", { $current_url: window.location.origin + url, app_slug: APP_SLUG });
    }
    trackDirect(url);
  }, [pathname, searchParams]);

  return <>{children}</>;
}
