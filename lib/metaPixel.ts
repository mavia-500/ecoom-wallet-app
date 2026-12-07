export const META_PIXEL_ID = "697594026040202";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    __hilyahMetaFired?: Set<string>;
    /** Script stub/loader finished (may not have called fbq init yet). */
    __hilyahPixelInit?: boolean;
    /** True after the first real fbq('init', pixelId, …) for this tab. */
    __hilyahFbConfigured?: boolean;
  }
}

type MetaEventParams = Record<string, string | number | string[] | undefined>;

/** Advanced Matching fields (Meta hashes these in the browser). */
export type MetaUserData = {
  em?: string;
  ph?: string;
  fn?: string;
  ln?: string;
  ct?: string;
  st?: string;
  country?: string;
  external_id?: string;
};

const VISITOR_ID_KEY = "hilyah_vid";

/** Stable per-browser visitor id for Meta external_id; undefined if storage is blocked. */
export function getMetaVisitorId(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    let id = window.localStorage.getItem(VISITOR_ID_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
      window.localStorage.setItem(VISITOR_ID_KEY, id);
    }
    return id;
  } catch {
    return undefined;
  }
}

type TrackOptions = {
  /** Meta eventID for Pixel ↔ CAPI deduplication. */
  eventID?: string;
  /** Customer info for Event Match Quality (phone, email, name, city, etc.). */
  userData?: MetaUserData;
};

function firedSet() {
  if (typeof window === "undefined") return null;
  if (!window.__hilyahMetaFired) window.__hilyahMetaFired = new Set();
  return window.__hilyahMetaFired;
}

function stableParamsKey(params?: MetaEventParams) {
  if (!params) return "";
  try {
    return JSON.stringify(params);
  } catch {
    return "";
  }
}

function clean(value?: string) {
  return (value || "").trim().toLowerCase();
}

/** Meta wants city lowercase with spaces removed (e.g. menlopark). */
function cleanCity(value?: string) {
  return clean(value).replace(/\s+/g, "");
}

/** Normalize PK phone to digits with country code (e.g. 923001234567). */
export function normalizeMetaPhone(phone?: string) {
  let digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("3")) digits = `92${digits}`;
  return digits;
}

export function buildMetaUserData(input: {
  fullName?: string;
  email?: string;
  phone?: string;
  city?: string;
  province?: string;
}): MetaUserData {
  const parts = (input.fullName || "").trim().split(/\s+/).filter(Boolean);
  const fn = clean(parts[0]);
  const ln = clean(parts.slice(1).join(" "));
  const em = clean(input.email);
  const ph = normalizeMetaPhone(input.phone);
  const ct = cleanCity(input.city);
  // Meta wants 2-letter region codes; skip free-text provinces (e.g. "punjab").
  const stRaw = clean(input.province);
  const st = stRaw.length === 2 ? stRaw : "";

  const data: MetaUserData = { country: "pk" };
  if (em) data.em = em;
  if (ph) data.ph = ph;
  if (fn) data.fn = fn;
  if (ln) data.ln = ln;
  if (ct) data.ct = ct;
  if (st) data.st = st;
  const externalId = getMetaVisitorId();
  if (externalId) data.external_id = externalId;
  return data;
}

function hasCustomerMatchFields(userData?: MetaUserData) {
  if (!userData) return false;
  return Boolean(
    userData.em || userData.ph || userData.fn || userData.ln || userData.ct,
  );
}

function withExternalId(userData?: MetaUserData): MetaUserData {
  const data: MetaUserData = { ...(userData || {}) };
  if (!data.external_id) {
    const externalId = getMetaVisitorId();
    if (externalId) data.external_id = externalId;
  }
  if (!data.country) data.country = "pk";
  return data;
}

function readCookie(name: string): string {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split(";").map((p) => p.trim());
  const match = parts.find((p) => p.startsWith(`${name}=`));
  if (!match) return "";
  return decodeURIComponent(match.slice(name.length + 1));
}

async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** SHA-256 hash every Advanced Matching field (Meta accepts pre-hashed values). */
async function hashUserData(
  userData: MetaUserData,
): Promise<Record<string, string>> {
  const entries = Object.entries(userData).filter(
    (entry): entry is [string, string] => Boolean(entry[1]),
  );
  const hashed: Record<string, string> = {};
  await Promise.all(
    entries.map(async ([key, value]) => {
      hashed[key] = await sha256Hex(value);
    }),
  );
  return hashed;
}

/**
 * Guaranteed Advanced Matching path: send hashed ud[] on the Pixel /tr request.
 * fbq('init') Advanced Matching is unreliable after an earlier init without PII.
 */
function sendHashedUserDataPurchase(
  eventID: string,
  params: MetaEventParams | undefined,
  hashedUd: Record<string, string>,
) {
  const q = new URLSearchParams();
  q.set("id", META_PIXEL_ID);
  q.set("ev", "Purchase");
  q.set("eid", eventID);
  q.set("noscript", "1");
  q.set("dl", window.location.href);

  const fbp = readCookie("_fbp");
  const fbc = readCookie("_fbc");
  if (fbp) q.set("fbp", fbp);
  if (fbc) q.set("fbc", fbc);

  for (const [key, value] of Object.entries(hashedUd)) {
    q.set(`ud[${key}]`, value);
  }

  if (params?.value != null) q.set("cd[value]", String(params.value));
  if (params?.currency) q.set("cd[currency]", String(params.currency));
  if (params?.content_name)
    q.set("cd[content_name]", String(params.content_name));
  if (params?.content_type)
    q.set("cd[content_type]", String(params.content_type));
  if (params?.num_items != null)
    q.set("cd[num_items]", String(params.num_items));
  if (params?.order_id) q.set("cd[order_id]", String(params.order_id));
  if (Array.isArray(params?.content_ids)) {
    q.set("cd[content_ids]", JSON.stringify(params.content_ids));
  }

  const url = `https://www.facebook.com/tr/?${q.toString()}`;
  const img = new Image();
  img.src = url;
}

/**
 * Attach Advanced Matching before track.
 * Prefer pre-hashed values; also keep plaintext init as a fallback.
 */
function applyUserData(
  userData?: MetaUserData,
  hashedUd?: Record<string, string>,
) {
  if (!window.fbq) return;

  const plain = withExternalId(userData);
  const payload = hashedUd && Object.keys(hashedUd).length > 0 ? hashedUd : plain;
  const hasMatch = hasCustomerMatchFields(plain);
  const hasAny = Object.keys(payload).length > 0;
  if (!hasAny) return;

  if (!window.__hilyahFbConfigured) {
    window.fbq("set", "autoConfig", false, META_PIXEL_ID);
    window.fbq("init", META_PIXEL_ID, payload);
    window.fbq("set", "autoConfig", false, META_PIXEL_ID);
    window.__hilyahFbConfigured = true;
    return;
  }

  if (!hasMatch && !plain.external_id) return;

  try {
    window.fbq("set", "userData", payload);
  } catch {
    // Older fbevents builds may not support set userData.
  }
  window.fbq("init", META_PIXEL_ID, payload);
}

/** Fire a Meta Pixel event; retries briefly if the script is still loading. */
export function trackMetaEvent(
  event: string,
  params?: MetaEventParams,
  options?: TrackOptions,
) {
  if (typeof window === "undefined") return;

  const eventID = options?.eventID;
  const userData = options?.userData;
  // Always dedupe: eventID when provided, otherwise short time-bucket so
  // Strict Mode / retry doubles collapse without blocking real later actions.
  const bucket = Math.floor(Date.now() / 2500);
  const dedupeKey = eventID
    ? `${event}:${eventID}`
    : `${event}:${stableParamsKey(params)}:${bucket}`;
  const fired = firedSet();

  if (fired?.has(dedupeKey)) return;

  const fire = () => {
    if (!window.fbq) return false;
    if (fired?.has(dedupeKey)) return true;

    // Mark before calling fbq so overlapping retries cannot double-send.
    fired?.add(dedupeKey);

    const enriching = hasCustomerMatchFields(userData);
    const wasConfigured = Boolean(window.__hilyahFbConfigured);

    const sendTrack = () => {
      if (!window.fbq) return;
      if (eventID) {
        window.fbq("track", event, params ?? {}, { eventID });
      } else {
        window.fbq("track", event, params);
      }
    };

    // Purchase with customer fields: hash + /tr ud[] beacon (reliable AM),
    // then init/track so Meta's JS path and auto CAPI mirror still run.
    if (event === "Purchase" && enriching && eventID && userData) {
      const plain = withExternalId(userData);
      void hashUserData(plain)
        .then((hashedUd) => {
          sendHashedUserDataPurchase(eventID, params, hashedUd);
          applyUserData(plain, hashedUd);
          if (wasConfigured) {
            window.setTimeout(sendTrack, 150);
          } else {
            sendTrack();
          }
        })
        .catch(() => {
          applyUserData(plain);
          sendTrack();
        });
      return true;
    }

    applyUserData(userData);
    if (wasConfigured && enriching) {
      window.setTimeout(sendTrack, 150);
    } else {
      sendTrack();
    }
    return true;
  };

  if (fire()) return;

  let attempts = 0;
  const id = window.setInterval(() => {
    attempts += 1;
    if (fire() || attempts >= 40) window.clearInterval(id);
  }, 500);
}
