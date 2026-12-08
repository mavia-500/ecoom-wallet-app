"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { bootTikTokPixel, captureTikTokClickId } from "@/lib/tiktokPixel";

/**
 * Loads TikTok Pixel after first paint (same 8s delay as Meta/GA/Clarity)
 * so LCP/TBT stay clean. Checkout loads immediately for CompletePayment.
 * SPA navigations fire ttq.page() once the pixel is ready.
 */
export default function TikTokPixel() {
  const pathname = usePathname();
  const skipNextPageView = useRef(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Capture ad click id immediately (even before deferred pixel boot).
    captureTikTokClickId();
    if (window.__hilyahTikTokInit) return;

    const onCheckout = window.location.pathname.startsWith("/placeorder");
    const delayMs = onCheckout ? 0 : 8000;
    const timer = window.setTimeout(bootTikTokPixel, delayMs);

    return () => window.clearTimeout(timer);
  }, []);

  // Client-side route changes only (boot already sends the first PageView).
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (skipNextPageView.current) {
      skipNextPageView.current = false;
      return;
    }
    if (!window.__hilyahTikTokInit || !window.ttq?.page) return;
    window.ttq.page();
  }, [pathname]);

  return null;
}
