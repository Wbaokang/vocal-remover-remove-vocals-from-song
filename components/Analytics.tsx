"use client";

// The site's analytics runtime (owner-accounts.md): a page_view on every page
// and the selling funnel's delegated listener, both through the one helper in
// lib/analytics.ts. Renders nothing. Vendor tags the owner connects in Studio
// are rendered from config.analyticsTags by the layout; none are connected,
// so the first-party events above are the site's only measurement.
import { useEffect } from "react";
import { installShipsiteFunnel, trackEvent, trackPageView } from "@/lib/analytics";

export function Analytics() {
  useEffect(() => {
    trackPageView();
    installShipsiteFunnel(trackEvent);
  }, []);
  return null;
}
