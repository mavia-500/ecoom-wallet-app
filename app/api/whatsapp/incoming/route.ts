import { NextResponse } from "next/server";
import dbConnect from "@/config/db";
import Orders from "@/models/order";
import { normalizeWhatsAppPhone } from "@/lib/whatsappBot";
import {
  classifyWhatsAppReply,
  phonesMatch,
} from "@/lib/whatsappReply";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/incoming
 * Called by the Oracle Baileys bot when a customer replies.
 * Body: { phone: string, message: string }
 * Auth: Authorization: Bearer <WHATSAPP_BOT_SECRET>
 *
 * YES → confirmed | NO → cancelled | anything else → pending
 */
export async function POST(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const secret = process.env.WHATSAPP_BOT_SECRET?.trim() || "";

  if (!secret || !token || token !== secret) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: { phone?: string; message?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const phone = normalizeWhatsAppPhone(String(body.phone || ""));
  const message = String(body.message || "").trim();
  if (!phone || phone.length < 10) {
    return NextResponse.json({ ok: false, error: "Invalid phone" }, { status: 400 });
  }
  if (!message) {
    return NextResponse.json({ ok: false, error: "Empty message" }, { status: 400 });
  }

  const confirmation = classifyWhatsAppReply(message);

  try {
    await dbConnect();

    // Match newest order for this phone (last ~200 orders is enough for this shop).
    const recent = await Orders.find({})
      .sort({ createdAt: -1 })
      .limit(200)
      .select("_id orderId phone whatsappConfirmation");

    const order = recent.find((o) => phonesMatch(o.phone, phone));
    if (!order) {
      return NextResponse.json({
        ok: true,
        matched: false,
        confirmation,
        reason: "no_order_for_phone",
      });
    }

    order.whatsappConfirmation = confirmation;
    order.whatsappReply = message;
    order.whatsappRepliedAt = new Date();
    await order.save();

    return NextResponse.json({
      ok: true,
      matched: true,
      orderId: order.orderId,
      confirmation,
      reply: message,
    });
  } catch (error) {
    console.error("WhatsApp incoming reply failed:", error);
    return NextResponse.json(
      { ok: false, error: "Server error" },
      { status: 500 },
    );
  }
}
