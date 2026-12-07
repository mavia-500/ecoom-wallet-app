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
  const st = clean(input.province);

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

/**
 * Attach Advanced Matching before track.
 * Meta often only keeps AM from the first init — so checkout must init
 * for the first time WITH phone/name, not with external_id alone.
 */
function applyUserData(userData?: MetaUserData) {
  if (!window.fbq) return;

  const data = withExternalId(userData);
  const hasMatch = hasCustomerMatchFields(data);
  const hasAny = Object.keys(data).some((k) =>
    Boolean(data[k as keyof MetaUserData]),
  );
  if (!hasAny) return;

  if (!window.__hilyahFbConfigured) {
    window.fbq("set", "autoConfig", false, META_PIXEL_ID);
    window.fbq("init", META_PIXEL_ID, data);
    window.fbq("set", "autoConfig", false, META_PIXEL_ID);
    window.__hilyahFbConfigured = true;
    return;
  }

  if (!hasMatch && !data.external_id) return;

  // Already configured (e.g. earlier PageView). Re-apply both ways Meta accepts.
  try {
    window.fbq("set", "userData", data);
  } catch {
    // Older fbevents builds may not support set userData.
  }
  window.fbq("init", META_PIXEL_ID, data);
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

    // If Pixel already inited earlier without phone/name, re-apply AM then
    // wait briefly so Meta attaches fields before Purchase leaves the browser.
    const wasConfigured = Boolean(window.__hilyahFbConfigured);
    const enriching = hasCustomerMatchFields(userData);
    applyUserData(userData);

    const send = () => {
      if (!window.fbq) return;
      if (eventID) {
        window.fbq("track", event, params ?? {}, { eventID });
      } else {
        window.fbq("track", event, params);
      }
    };

    if (wasConfigured && enriching) {
      window.setTimeout(send, 150);
    } else {
      send();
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
