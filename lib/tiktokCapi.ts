import { createHash } from "crypto";

/** Same Pixel ID as lib/tiktokPixel.ts (kept local so this file stays server-safe). */
const TIKTOK_PIXEL_ID = "DCBV213C77U1QTFO14FG";
const TIKTOK_EVENTS_ENDPOINT =
  "https://business-api.tiktok.com/open_api/v1.3/event/track/";

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function clean(value?: string) {
  return (value || "").trim().toLowerCase();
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

function readCookie(cookieHeader: string | null, name: string) {
  if (!cookieHeader) return "";
  const parts = cookieHeader.split(";").map((p) => p.trim());
  const match = parts.find((p) => p.startsWith(`${name}=`));
  if (!match) return "";
  return decodeURIComponent(match.slice(name.length + 1));
}

export type TikTokCapiContent = {
  content_id: string;
  content_type?: string;
  content_name?: string;
  content_category?: string;
  price?: number;
  /** Mapped to TikTok contents[].quantity */
  num_items?: number;
};

export type TikTokCapiEventInput = {
  event: "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase";
  eventId: string;
  value?: number;
  currency?: string;
  contents?: TikTokCapiContent[];
  orderId?: string;
  email?: string;
  phone?: string;
  externalId?: string;
  /** Raw Cookie header (for _ttp). */
  cookieHeader?: string | null;
  /** Explicit ttp if already extracted client-side. */
  ttp?: string;
  /** TikTok click id from ad landing URL. */
  ttclid?: string;
  eventSourceUrl?: string;
  clientUserAgent?: string | null;
  clientIp?: string | null;
};

/**
 * Send a web event to TikTok Events API 2.0.
 * Uses the same event_id as the browser Pixel so TikTok deduplicates.
 * No-ops when TIKTOK_EVENTS_ACCESS_TOKEN is missing.
 */
export async function sendTikTokCapiEvent(input: TikTokCapiEventInput) {
  const token = process.env.TIKTOK_EVENTS_ACCESS_TOKEN?.trim();
  if (!token) {
    return { sent: false, reason: "token_missing" as const };
  }

  const user: Record<string, string> = {};

  const em = clean(input.email);
  if (em) user.email = sha256(em);

  const ph = normalizePhoneE164(input.phone);
  if (ph) user.phone = sha256(ph);

  if (input.externalId?.trim()) {
    user.external_id = sha256(clean(input.externalId));
  }

  const ttp =
    input.ttp?.trim() || readCookie(input.cookieHeader || null, "_ttp");
  if (ttp) user.ttp = ttp;

  if (input.ttclid?.trim()) user.ttclid = input.ttclid.trim();
  if (input.clientIp) user.ip = input.clientIp;
  if (input.clientUserAgent) user.user_agent = input.clientUserAgent;

  const properties: Record<string, unknown> = {
    content_type: "product",
    currency: input.currency || "PKR",
  };
  if (input.value != null) properties.value = input.value;
  if (input.orderId) properties.order_id = input.orderId;

  if (input.contents?.length) {
    properties.contents = input.contents.map((item) => {
      const row: Record<string, string | number> = {
        content_id: item.content_id,
      };
      if (item.content_name) row.content_name = item.content_name;
      if (item.content_category) row.content_category = item.content_category;
      if (item.price != null) row.price = item.price;
      if (item.num_items != null) row.quantity = item.num_items;
      return row;
    });
    properties.content_ids = input.contents.map((c) => c.content_id);
    const totalQty = input.contents.reduce(
      (sum, c) => sum + (c.num_items ?? 1),
      0,
    );
    properties.num_items = totalQty;
  }

  const payload = {
    event_source: "web",
    event_source_id: TIKTOK_PIXEL_ID,
    data: [
      {
        event: input.event,
        event_time: Math.floor(Date.now() / 1000),
        event_id: input.eventId,
        user,
        properties,
        page: {
          url:
            input.eventSourceUrl ||
            "https://www.hilyah.online/",
        },
      },
    ],
  };

  // TikTok rejects requests from banned countries (our Amplify region is Mumbai),
  // so route through a forwarder outside India when configured.
  const proxyUrl = process.env.TIKTOK_EVENTS_PROXY_URL?.trim();
  const proxyKey = process.env.TIKTOK_EVENTS_PROXY_KEY?.trim();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Access-Token": token,
  };
  if (proxyUrl && proxyKey) headers["X-Proxy-Key"] = proxyKey;

  try {
    const res = await fetch(proxyUrl || TIKTOK_EVENTS_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const text = await res.text().catch(() => "");
    let json: { code?: number; message?: string; data?: unknown } = {};
    try {
      json = JSON.parse(text);
    } catch {
      // Non-JSON body (e.g. HTML error page); logged raw below.
    }
    // TikTok returns HTTP 200 with code 0 on success.
    if (!res.ok || (typeof json.code === "number" && json.code !== 0)) {
      console.error(
        "TikTok Events API failed:",
        res.status,
        res.statusText,
        text.slice(0, 500),
      );
      return {
        sent: false,
        reason: "api_error" as const,
        errorMessage: json.message,
        code: json.code,
      };
    }
    return { sent: true, reason: "ok" as const };
  } catch (error) {
    console.error("TikTok Events API exception:", error);
    return { sent: false, reason: "exception" as const };
  }
}

export type TikTokCapiPurchaseInput = Omit<
  TikTokCapiEventInput,
  "event" | "eventId"
> & {
  orderId: string;
};

/** Convenience wrapper for Purchase (same event_id as browser Pixel = order id). */
export async function sendTikTokCapiPurchase(input: TikTokCapiPurchaseInput) {
  return sendTikTokCapiEvent({
    ...input,
    event: "Purchase",
    eventId: input.orderId,
    orderId: input.orderId,
  });
}
