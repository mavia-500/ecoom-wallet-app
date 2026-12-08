import { NextResponse } from "next/server";
import { sendTikTokCapiEvent } from "@/lib/tiktokCapi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = new Set([
  "ViewContent",
  "AddToCart",
  "InitiateCheckout",
  "Purchase",
]);

type Body = {
  event?: string;
  eventId?: string;
  value?: number;
  currency?: string;
  contents?: Array<{
    content_id: string;
    content_type?: string;
    content_name?: string;
    content_category?: string;
    price?: number;
    num_items?: number;
  }>;
  orderId?: string;
  email?: string;
  phone?: string;
  externalId?: string;
  ttp?: string;
  ttclid?: string;
  url?: string;
};

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ ok: false, reason: "bad_json" }, { status: 400 });
  }

  const event = body.event;
  const eventId = typeof body.eventId === "string" ? body.eventId.trim() : "";
  if (!event || !ALLOWED.has(event) || !eventId) {
    return NextResponse.json(
      { ok: false, reason: "invalid_event" },
      { status: 400 },
    );
  }

  const result = await sendTikTokCapiEvent({
    event: event as
      | "ViewContent"
      | "AddToCart"
      | "InitiateCheckout"
      | "Purchase",
    eventId,
    value: body.value,
    currency: body.currency || "PKR",
    contents: body.contents,
    orderId: body.orderId,
    email: body.email,
    phone: body.phone,
    externalId: body.externalId,
    ttp: body.ttp,
    ttclid: body.ttclid,
    cookieHeader: req.headers.get("cookie"),
    eventSourceUrl: body.url,
    clientUserAgent: req.headers.get("user-agent"),
    clientIp:
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip"),
  });

  return NextResponse.json({
    ok: result.sent,
    reason: result.reason,
  });
}
