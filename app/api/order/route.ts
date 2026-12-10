import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import dbConnect from "@/config/db";
import Orders from "@/models/order";
import { sendMetaCapiPurchase } from "@/lib/metaCapi";
import { sendTikTokCapiPurchase } from "@/lib/tiktokCapi";
import { sendWhatsAppOrderConfirmation } from "@/lib/whatsappBot";
import { DELIVERY_CHARGE, withDelivery } from "@/lib/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type CartItemPayload = {
  id: number | string;
  title: string;
  image?: string;
  color?: string;
  price: number | string;
  discountedPrice?: number | string;
  category?: string;
  quantity?: number | string;
};

async function sendWithGmail(adminEmail: string, subject: string, html: string) {
  const user = process.env.EMAIL_USER?.trim();
  // Google shows app passwords with spaces; SMTP login needs 16 chars with no spaces.
  const pass = process.env.EMAIL_PASS?.replace(/\s+/g, "").trim();
  if (!user || !pass) {
    console.error(
      "Gmail skipped: EMAIL_USER or EMAIL_PASS is not set on this server set them first",
    );
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });

    await transporter.sendMail({
      from: `"Hilyah Orders" <${user}>`,
      to: adminEmail,
      subject,
      html,
    });
    return true;
  } catch (error) {
    console.error("Gmail send failed, will try fallback:", error);
    return false;
  }
}

function envFlags() {
  return {
    gmailConfigured: Boolean(
      process.env.EMAIL_USER?.trim() &&
        process.env.EMAIL_PASS?.replace(/\s+/g, ""),
    ),
    hasEmailUser: Boolean(process.env.EMAIL_USER?.trim()),
    hasEmailPass: Boolean(process.env.EMAIL_PASS?.replace(/\s+/g, "")),
    adminConfigured: Boolean(process.env.ADMIN_EMAIL || process.env.EMAIL_USER),
    mongoConfigured: Boolean(process.env.MONGO_URI),
  };
}

async function saveOrder(payload: Record<string, unknown>) {
  try {
    await dbConnect();
    await Orders.create(payload);
    return { saved: true, saveError: "" };
  } catch (error) {
    const saveError =
      error instanceof Error ? error.message : "Unknown order save error";
    console.error("Order save failed:", error);
    return { saved: false, saveError };
  }
}

function normalizeItems(body: any): CartItemPayload[] {
  if (Array.isArray(body.cartItems) && body.cartItems.length > 0) {
    return body.cartItems;
  }

  const item = body.itemData;
  if (item?.title) {
    return [
      {
        id: item.id,
        title: item.title,
        image: item.image,
        color: item.color,
        price: item.price,
        discountedPrice: item.discountedPrice,
        quantity: 1,
      },
    ];
  }

  return [];
}

export async function GET() {
  return NextResponse.json(envFlags());
}

export async function POST(req: Request) {
  const orderId = crypto.randomUUID();
  const body = await req.json();
  const { fullName, email, phone, address, province, city, notes } =
    body.formData || {};
  const metaExternalId =
    typeof body.metaExternalId === "string" ? body.metaExternalId : "";

  const items = normalizeItems(body);

  if (!fullName || !phone || !address) {
    return NextResponse.json(
      {
        message:
          "All the fields are required except email and notes. Please fill the remaining fields or contact us on WhatsApp.",
      },
      { status: 401 },
    );
  }

  if (items.length === 0) {
    return NextResponse.json(
      { message: "No products in this order." },
      { status: 401 },
    );
  }

  const lines = items.map((item) => {
    const qty = Number(item.quantity || 1);
    const unit = Number(item.price) - Number(item.discountedPrice || 0);
    const lineTotal = unit * qty;
    return {
      ...item,
      qty,
      unit,
      lineTotal,
    };
  });

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const total = withDelivery(subtotal);

  const adminEmail =
    process.env.ADMIN_EMAIL || process.env.EMAIL_USER || "hilyah967@gmail.com";

  const subject = `New Hilyah Order ${fullName} (Rs ${total})`;

  const itemsHtml = lines
    .map(
      (line) => `
      <tr>
        <td style="padding:6px 8px;border:1px solid #ddd;">${line.title}</td>
        <td style="padding:6px 8px;border:1px solid #ddd;">${line.color || " "}</td>
        <td style="padding:6px 8px;border:1px solid #ddd;">${line.qty}</td>
        <td style="padding:6px 8px;border:1px solid #ddd;">Rs ${line.unit}</td>
        <td style="padding:6px 8px;border:1px solid #ddd;">Rs ${line.lineTotal}</td>
      </tr>`,
    )
    .join("");

  const html = `
    <h2>New Order Received</h2>
    <p><strong>Order ID:</strong> ${orderId}</p>
    <h3>Customer</h3>
    <p><strong>Name:</strong> ${fullName}</p>
    <p><strong>Email:</strong> ${email || "Not provided"}</p>
    <p><strong>Phone:</strong> ${phone}</p>
    <p><strong>Address:</strong> ${address}</p>
    <p><strong>Province:</strong> ${province || "Not provided"}</p>
    <p><strong>City:</strong> ${city || "Not provided"}</p>
    <p><strong>Notes:</strong> ${notes || " "}</p>
    <h3>Items</h3>
    <table style="border-collapse:collapse;width:100%;font-size:14px;">
      <thead>
        <tr>
          <th style="padding:6px 8px;border:1px solid #ddd;text-align:left;">Product</th>
          <th style="padding:6px 8px;border:1px solid #ddd;text-align:left;">Color</th>
          <th style="padding:6px 8px;border:1px solid #ddd;text-align:left;">Qty</th>
          <th style="padding:6px 8px;border:1px solid #ddd;text-align:left;">Unit</th>
          <th style="padding:6px 8px;border:1px solid #ddd;text-align:left;">Total</th>
        </tr>
      </thead>
      <tbody>${itemsHtml}</tbody>
    </table>
    <p style="margin-top:12px;"><strong>Subtotal:</strong> Rs ${subtotal}</p>
    <p><strong>Delivery:</strong> Rs ${DELIVERY_CHARGE}</p>
    <p><strong>Grand Total:</strong> Rs ${total}</p>
  `;

  const flags = envFlags();
  let emailed = false;
  let emailError = flags.gmailConfigured ? "gmail_failed" : "gmail_env_missing";

  try {
    console.log("Order email env:", flags);
    emailed = await sendWithGmail(adminEmail, subject, html);
    emailError = emailed ? "" : emailError;
  } catch (error) {
    console.error("Error sending order email:", error);
    emailError = "email_exception";
  }

  const { saved, saveError } = await saveOrder({
    orderId,
    fullName,
    email: email || "",
    phone,
    address,
    province: province || "",
    city: city || "",
    notes: notes || "",
    items: lines.map((line) => ({
      id: line.id,
      title: line.title,
      color: line.color || "",
      qty: line.qty,
      unit: line.unit,
      lineTotal: line.lineTotal,
    })),
    subtotal,
    delivery: DELIVERY_CHARGE,
    total,
    emailed,
  });

  // Await CAPI before responding — background void calls are often killed on
  // Vercel/serverless right after the HTTP response is sent.
  const cookieHeader = req.headers.get("cookie");
  const clientUserAgent = req.headers.get("user-agent");
  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip");
  const contentIds = lines.map(
    (line) => `${line.category || "product"}_${line.id}`,
  );
  const tiktokContents = lines.map((line) => ({
    content_id: `${line.category || "product"}_${line.id}`,
    content_type: "product",
    content_name: line.title,
    content_category: String(line.category || "product"),
    price: line.unit,
    num_items: line.qty,
  }));

  let capiSent = false;
  let capiReason = "not_attempted";
  try {
    const capi = await sendMetaCapiPurchase({
      orderId,
      value: total,
      currency: "PKR",
      contentName: lines.map((line) => line.title).join(", "),
      contentIds,
      numItems: lines.reduce((sum, line) => sum + line.qty, 0),
      fullName,
      email,
      phone,
      city,
      province,
      externalId: metaExternalId,
      cookieHeader,
      clientUserAgent,
      clientIp,
      eventSourceUrl: "https://www.hilyah.online/placeorder",
    });
    capiSent = capi.sent;
    capiReason = capi.reason;
    if (!capi.sent) {
      console.warn("Meta CAPI Purchase not sent:", capi.reason);
    }
  } catch (error) {
    capiReason = "exception";
    console.error("Meta CAPI send skipped/failed:", error);
  }

  let tiktokCapiSent = false;
  let tiktokCapiReason = "not_attempted";
  try {
    const ttclid =
      typeof body.ttclid === "string" ? body.ttclid.trim() : "";
    const tiktok = await sendTikTokCapiPurchase({
      orderId,
      value: total,
      currency: "PKR",
      contents: tiktokContents,
      email,
      phone,
      externalId: metaExternalId,
      cookieHeader,
      ttclid,
      clientUserAgent,
      clientIp,
      eventSourceUrl: "https://www.hilyah.online/placeorder",
    });
    tiktokCapiSent = tiktok.sent;
    tiktokCapiReason = tiktok.reason;
    if (!tiktok.sent) {
      console.warn("TikTok Events API Purchase not sent:", tiktok.reason);
    }
  } catch (error) {
    tiktokCapiReason = "exception";
    console.error("TikTok Events API send skipped/failed:", error);
  }

  let whatsappSent = false;
  let whatsappReason = "not_attempted";
  if (emailed || saved) {
    // Await send so Amplify/serverless does not kill the request early.
    // Cap wait so a down bot cannot hang checkout forever.
    const productNames = lines.map(
      (line) => `${line.title} (Qty: ${line.qty})`,
    );
    try {
      const wa = await Promise.race([
        sendWhatsAppOrderConfirmation({
          phone,
          fullName,
          orderId,
          total,
          productNames,
        }),
        new Promise<{ sent: false; reason: string }>((resolve) =>
          setTimeout(
            () => resolve({ sent: false, reason: "timeout" }),
            12_000,
          ),
        ),
      ]);
      whatsappSent = wa.sent;
      whatsappReason = wa.reason;
      if (!wa.sent) {
        console.warn(
          "WhatsApp order confirmation not sent:",
          wa.reason,
          "detail" in wa ? wa.detail : "",
        );
      }
    } catch (error) {
      whatsappReason = "exception";
      console.error("WhatsApp confirmation skipped/failed:", error);
    }

    return NextResponse.json(
      {
        message: "Order placed successfully!",
        orderId,
        emailed,
        saved,
        capiSent,
        capiReason,
        tiktokCapiSent,
        tiktokCapiReason,
        whatsappSent,
        whatsappReason,
        ...flags,
      },
      { status: 200 },
    );
  }

  return NextResponse.json(
    {
      message:
        "Order details could not be emailed. Please contact us on WhatsApp with your order.",
      orderId,
      emailed: false,
      saved: false,
      emailError,
      saveError,
      ...flags,
    },
    { status: 500 },
  );
}
