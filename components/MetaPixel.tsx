"use client";

import { useEffect } from "react";
import {
  META_PIXEL_ID,
  getMetaVisitorId,
  trackMetaEvent,
} from "@/lib/metaPixel";

/**
 * Original bug (since first install): the Meta base snippet ends with
 *   fbq('init'); fbq('track', 'PageView');
 * outside the `if (f.fbq) return` guard. When Next/React mounts the client
 * script twice, init + PageView run again and Meta shows every event x2.
 *
 * This loader inits the pixel once per tab and never remounts that snippet.
 *
 * Checkout special case: do NOT call fbq('init') here. Meta often keeps
 * Advanced Matching only from the first init. Purchase must be that first
 * init (with phone/name/country), otherwise those fields never attach to
 * Browser or Meta's mirrored Server Purchase events.
 */
export default function MetaPixel() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.__hilyahPixelInit) return;

    const ensureStub = () => {
      if (window.fbq) return;

      const n = function (...args: unknown[]) {
        const self = n as typeof n & {
          callMethod?: (...a: unknown[]) => void;
          queue: unknown[];
          push: typeof n;
          loaded: boolean;
          version: string;
        };
        if (self.callMethod) self.callMethod(...args);
        else self.queue.push(args);
      } as ((...args: unknown[]) => void) & {
        callMethod?: (...a: unknown[]) => void;
        queue: unknown[];
        push: (...args: unknown[]) => void;
        loaded: boolean;
        version: string;
      };
      n.queue = [];
      n.loaded = true;
      n.version = "2.0";
      n.push = n;
      window.fbq = n;
      (window as Window & { _fbq?: typeof window.fbq })._fbq = n;

      if (
        !document.querySelector(
          'script[src*="connect.facebook.net"][src*="fbevents.js"]',
        )
      ) {
        const script = document.createElement("script");
        script.async = true;
        script.src = "https://connect.facebook.net/en_US/fbevents.js";
        const first = document.getElementsByTagName("script")[0];
        first?.parentNode?.insertBefore(script, first);
      }
    };

    const boot = () => {
      if (window.__hilyahPixelInit) return;
      window.__hilyahPixelInit = true;

      ensureStub();

      const onCheckout = window.location.pathname.startsWith("/placeorder");

      // Checkout: script only. Purchase trackMetaEvent will init with full AM.
      if (onCheckout) {
        window.fbq?.("set", "autoConfig", false, META_PIXEL_ID);
        return;
      }

      // Disable Meta autoConfig before init so button-click / estimated Purchase
      // (ob3_plugin-set_ / cs_est) does not duplicate our manual Purchase.
      window.fbq?.("set", "autoConfig", false, META_PIXEL_ID);
      const externalId = getMetaVisitorId();
      if (externalId) {
        window.fbq?.("init", META_PIXEL_ID, { external_id: externalId });
      } else {
        window.fbq?.("init", META_PIXEL_ID);
      }
      window.__hilyahFbConfigured = true;
      // Re-assert after init in case fbevents.js resets opt-ins on load.
      window.fbq?.("set", "autoConfig", false, META_PIXEL_ID);
      // Dedupe key so a Strict Mode remount cannot send PageView twice.
      trackMetaEvent("PageView", undefined, { eventID: "pv:session" });
    };

    // Checkout needs the pixel script immediately for Purchase; elsewhere delay for LCP.
    const onCheckout = window.location.pathname.startsWith("/placeorder");
    const delayMs = onCheckout ? 0 : 8000;
    const timer = window.setTimeout(boot, delayMs);

    return () => window.clearTimeout(timer);
  }, []);

  return null;
}
