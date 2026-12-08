import { getMetaVisitorId } from "@/lib/metaPixel";

export const TIKTOK_PIXEL_ID = "DCBV213C77U1QTFO14FG";

declare global {
  interface Window {
    // TikTok installs an array-like queue with methods attached.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ttq?: any;
    TiktokAnalyticsObject?: string;
    __hilyahTikTokInit?: boolean;
    __hilyahTikTokFired?: Set<string>;
  }
}

/** Official TikTok contents[] item. */
export type TikTokContent = {
  content_id: string;
  content_type?: string;
  content_name?: string;
  content_category?: string;
  price?: number;
  num_items?: number;
};

export type TikTokEventParams = {
  contents?: TikTokContent[];
  value?: number;
  currency?: string;
  query?: string;
  order_id?: string;
};

type TrackOptions = {
  /** TikTok event_id for deduplication. */
  eventID?: string;
  /** Plaintext email — hashed with SHA-256 before ttq.identify. */
  email?: string;
  /** Plaintext phone — normalized then hashed before ttq.identify. */
  phone?: string;
  /** When false, skip identify (e.g. Search without PII). Default true for commerce. */
  identify?: boolean;
};

function firedSet() {
  if (typeof window === "undefined") return null;
  if (!window.__hilyahTikTokFired) window.__hilyahTikTokFired = new Set();
  return window.__hilyahTikTokFired;
}

function stableParamsKey(params?: TikTokEventParams) {
  if (!params) return "";
  try {
    return JSON.stringify(params);
  } catch {
    return "";
  }
}

async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Normalize PK phone to E.164 (+923…) before hashing. */
function normalizePhoneE164(phone?: string) {
  let digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("3")) digits = `92${digits}`;
  return digits ? `+${digits}` : "";
}

function toTikTokPayload(params?: TikTokEventParams) {
  if (!params) return undefined;

  const payload: Record<string, unknown> = {};

  if (params.contents?.length) {
    payload.contents = params.contents.map((item) => {
      const row: Record<string, string | number> = {
        content_id: item.content_id,
        content_type: item.content_type || "product",
      };
      if (item.content_name) row.content_name = item.content_name;
      if (item.content_category) row.content_category = item.content_category;
      if (item.price != null) row.price = item.price;
      if (item.num_items != null) row.num_items = item.num_items;
      return row;
    });
  }

  if (params.value != null) payload.value = params.value;
  if (params.currency) payload.currency = params.currency;
  if (params.query) payload.query = params.query;
  if (params.order_id) payload.order_id = params.order_id;

  return Object.keys(payload).length > 0 ? payload : undefined;
}

/**
 * ttq.identify with SHA-256 hashed PII (TikTok requirement).
 * Always attaches hashed external_id when available.
 */
async function identifyHashed(options?: {
  email?: string;
  phone?: string;
}) {
  if (!window.ttq?.identify) return;

  const payload: Record<string, string> = {};

  const email = (options?.email || "").trim().toLowerCase();
  if (email) payload.email = await sha256Hex(email);

  const phone = normalizePhoneE164(options?.phone);
  if (phone) payload.phone_number = await sha256Hex(phone);

  const externalId = getMetaVisitorId();
  if (externalId) payload.external_id = await sha256Hex(externalId);

  if (Object.keys(payload).length === 0) return;
  window.ttq.identify(payload);
}

/**
 * Official TikTok stub (queues until events.js loads). Idempotent.
 */
export function ensureTikTokStub() {
  if (typeof window === "undefined") return;
  if (window.ttq?.load) return;

  const w = window;
  const d = document;
  const t = "ttq";

  w.TiktokAnalyticsObject = t;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ttq: any = (w[t] = w[t] || []);
  ttq.methods = [
    "page",
    "track",
    "identify",
    "instances",
    "debug",
    "on",
    "off",
    "once",
    "ready",
    "alias",
    "group",
    "enableCookie",
    "disableCookie",
    "holdConsent",
    "revokeConsent",
    "grantConsent",
  ];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ttq.setAndDefer = function (target: any, method: string) {
    target[method] = function (...args: unknown[]) {
      target.push([method, ...args]);
    };
  };
  for (let i = 0; i < ttq.methods.length; i++) {
    ttq.setAndDefer(ttq, ttq.methods[i]);
  }
  ttq.instance = function (id: string) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const e: any = ttq._i[id] || [];
    for (let n = 0; n < ttq.methods.length; n++) {
      ttq.setAndDefer(e, ttq.methods[n]);
    }
    return e;
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ttq.load = function (pixelId: string, options?: any) {
    const src = "https://analytics.tiktok.com/i18n/pixel/events.js";
    ttq._i = ttq._i || {};
    ttq._i[pixelId] = [];
    ttq._i[pixelId]._u = src;
    ttq._t = ttq._t || {};
    ttq._t[pixelId] = +new Date();
    ttq._o = ttq._o || {};
    ttq._o[pixelId] = options || {};
    if (
      !d.querySelector(
        'script[src*="analytics.tiktok.com/i18n/pixel/events.js"]',
      )
    ) {
      const script = d.createElement("script");
      script.type = "text/javascript";
      script.async = true;
      script.src = `${src}?sdkid=${pixelId}&lib=${t}`;
      const first = d.getElementsByTagName("script")[0];
      first?.parentNode?.insertBefore(script, first);
    }
  };
}

const TTCLID_KEY = "hilyah_ttclid";
const CAPI_BROWSER_EVENTS = new Set([
  "ViewContent",
  "AddToCart",
  "InitiateCheckout",
]);

/** Persist ttclid from TikTok ad landing URLs for Events API matching. */
export function captureTikTokClickId() {
  if (typeof window === "undefined") return;
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("ttclid");
    if (fromUrl) {
      window.localStorage.setItem(TTCLID_KEY, fromUrl);
    }
  } catch {
    // ignore
  }
}

function getStoredTtclid(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(TTCLID_KEY) || "";
  } catch {
    return "";
  }
}

function readBrowserCookie(name: string): string {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split(";").map((p) => p.trim());
  const match = parts.find((p) => p.startsWith(`${name}=`));
  if (!match) return "";
  return decodeURIComponent(match.slice(name.length + 1));
}

/**
 * Fire-and-forget server Events API mirror (same event_id as browser Pixel).
 * Purchase is sent from /api/order instead (richer PII).
 */
function mirrorTikTokCapi(
  event: string,
  params: TikTokEventParams | undefined,
  options: TrackOptions | undefined,
  eventID: string,
) {
  if (!CAPI_BROWSER_EVENTS.has(event)) return;

  const body = JSON.stringify({
    event,
    eventId: eventID,
    value: params?.value,
    currency: params?.currency || "PKR",
    contents: params?.contents,
    orderId: params?.order_id,
    email: options?.email,
    phone: options?.phone,
    externalId: getMetaVisitorId() || "",
    ttp: readBrowserCookie("_ttp"),
    ttclid: getStoredTtclid(),
    url: window.location.href,
  });

  try {
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/tiktok-events", blob)) return;
    }
  } catch {
    // fall through to fetch
  }

  void fetch("/api/tiktok-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {
    // never block UX
  });
}

/** Boot pixel once: load SDK + initial PageView. */
export function bootTikTokPixel() {
  if (typeof window === "undefined") return;
  if (window.__hilyahTikTokInit) return;
  window.__hilyahTikTokInit = true;

  captureTikTokClickId();
  ensureTikTokStub();
  window.ttq.load(TIKTOK_PIXEL_ID);
  window.ttq.page();
}

/** Fire a TikTok standard event; retries briefly if the stub is not ready. */
export function trackTikTokEvent(
  event: string,
  params?: TikTokEventParams,
  options?: TrackOptions,
) {
  if (typeof window === "undefined") return;

  const eventID = options?.eventID;
  const bucket = Math.floor(Date.now() / 2500);
  const dedupeKey = eventID
    ? `${event}:${eventID}`
    : `${event}:${stableParamsKey(params)}:${bucket}`;
  const fired = firedSet();
  if (fired?.has(dedupeKey)) return;

  const shouldIdentify = options?.identify !== false;
  const resolvedEventId =
    eventID || `${event}:${stableParamsKey(params)}:${bucket}`;

  const fire = async () => {
    if (!window.ttq) return false;
    if (fired?.has(dedupeKey)) return true;
    fired?.add(dedupeKey);

    if (shouldIdentify) {
      try {
        await identifyHashed({
          email: options?.email,
          phone: options?.phone,
        });
      } catch {
        // Tracking must never break checkout / cart UX.
      }
    }

    const payload = toTikTokPayload(params);
    const trackOpts = eventID ? { event_id: eventID } : undefined;
    if (payload && trackOpts) {
      window.ttq.track(event, payload, trackOpts);
    } else if (payload) {
      window.ttq.track(event, payload);
    } else if (trackOpts) {
      window.ttq.track(event, {}, trackOpts);
    } else {
      window.ttq.track(event);
    }

    // Mirror to Events API after browser track (deduped by event_id).
    mirrorTikTokCapi(event, params, options, resolvedEventId);
    return true;
  };

  // Queue early conversion events; load SDK immediately if boot was deferred.
  ensureTikTokStub();
  if (!window.__hilyahTikTokInit) {
    window.__hilyahTikTokInit = true;
    captureTikTokClickId();
    window.ttq.load(TIKTOK_PIXEL_ID);
  }

  void (async () => {
    if (await fire()) return;

    let attempts = 0;
    const id = window.setInterval(() => {
      attempts += 1;
      void fire().then((ok) => {
        if (ok || attempts >= 40) window.clearInterval(id);
      });
    }, 500);
  })();
}
