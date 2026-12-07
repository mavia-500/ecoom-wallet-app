import { createHash } from "crypto";

/** Same Pixel ID as lib/metaPixel.ts (kept local so this file stays server-safe). */
const META_PIXEL_ID = "697594026040202";

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function clean(value?: string) {
  return (value || "").trim().toLowerCase();
}

function cleanCity(value?: string) {
  return clean(value).replace(/\s+/g, "");
}

/** Normalize PK phone to digits with country code (e.g. 923001234567). */
function normalizePhone(phone?: string) {
  let digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("3")) digits = `92${digits}`;
  return digits;
}

function readCookie(cookieHeader: string | null, name: string) {
  if (!cookieHeader) return "";
  const parts = cookieHeader.split(";").map((p) => p.trim());
  const match = parts.find((p) => p.startsWith(`${name}=`));
  if (!match) return "";
  return decodeURIComponent(match.slice(name.length + 1));
}

export type MetaCapiPurchaseInput = {
  orderId: string;
  value: number;
  currency?: string;
  contentName?: string;
  contentIds?: string[];
  numItems?: number;
  fullName?: string;
  email?: string;
  phone?: string;
  city?: string;
  province?: string;
  /** Raw Cookie header from the order request (for _fbp / _fbc). */
  cookieHeader?: string | null;
  eventSourceUrl?: string;
  clientUserAgent?: string | null;
  clientIp?: string | null;
  /** Same visitor id the Pixel sends as external_id (will be hashed). */
  externalId?: string;
};

/**
 * Send Purchase to Meta Conversions API with hashed customer data.
 * Uses the same event_id as the browser Pixel so Meta deduplicates.
 * No-ops when META_CAPI_ACCESS_TOKEN is missing.
 */
export async function sendMetaCapiPurchase(input: MetaCapiPurchaseInput) {
  const token = process.env.META_CAPI_ACCESS_TOKEN?.trim();
  if (!token) {
    return { sent: false, reason: "token_missing" as const };
  }

  const parts = (input.fullName || "").trim().split(/\s+/).filter(Boolean);
  const fn = clean(parts[0]);
  const ln = clean(parts.slice(1).join(" "));
  const em = clean(input.email);
  const ph = normalizePhone(input.phone);
  const ct = cleanCity(input.city);
  const stRaw = clean(input.province);
  // Meta wants 2-letter region codes only; skip free-text provinces.
  const st = stRaw.length === 2 ? stRaw : "";

  const userData: Record<string, string | string[]> = {
    country: [sha256("pk")],
  };
  if (em) userData.em = [sha256(em)];
  if (ph) userData.ph = [sha256(ph)];
  if (fn) userData.fn = [sha256(fn)];
  if (ln) userData.ln = [sha256(ln)];
  if (ct) userData.ct = [sha256(ct)];
  if (st) userData.st = [sha256(st)];
  if (input.externalId?.trim()) {
    userData.external_id = [sha256(clean(input.externalId))];
  }

  const fbp = readCookie(input.cookieHeader || null, "_fbp");
  const fbc = readCookie(input.cookieHeader || null, "_fbc");
  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;
  if (input.clientUserAgent) userData.client_user_agent = input.clientUserAgent;
  if (input.clientIp) userData.client_ip_address = input.clientIp;

  const customData: Record<string, string | number | string[]> = {
    value: input.value,
    currency: input.currency || "PKR",
    content_type: "product",
    order_id: input.orderId,
  };
  if (input.contentName) customData.content_name = input.contentName;
  if (input.contentIds?.length) customData.content_ids = input.contentIds;
  if (typeof input.numItems === "number") customData.num_items = input.numItems;

  const payload = {
    data: [
      {
        event_name: "Purchase",
        event_time: Math.floor(Date.now() / 1000),
        event_id: input.orderId,
        event_source_url:
          input.eventSourceUrl || "https://www.hilyah.online/placeorder",
        action_source: "website",
        user_data: userData,
        custom_data: customData,
      },
    ],
  };
  try {
    const url = `https://graph.facebook.com/v21.0/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(token)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json().catch(() => ({}))) as {
      events_received?: number;
      error?: { message?: string; type?: string; code?: number };
    };
    if (!res.ok) {
      console.error("Meta CAPI Purchase failed:", json?.error || json);
      return {
        sent: false,
        reason: "api_error" as const,
        errorMessage: json?.error?.message,
      };
    }
    return {
      sent: true,
      reason: "ok" as const,
      eventsReceived: json.events_received,
    };
  } catch (error) {
    console.error("Meta CAPI Purchase exception:", error);
    return { sent: false, reason: "exception" as const };
  }
}
