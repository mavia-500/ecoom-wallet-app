/**
 * WhatsApp Cloud API — order confirmation to the customer.
 *
 * Prefer calling the Node server (whatsapp-server/) when WHATSAPP_SERVER_URL
 * is set. Otherwise send directly to Meta Graph API from this Next.js route.
 *
 * Template body vars: {{1}} name, {{2}} order id, {{3}} total
 *
 * Env:
 *   WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID  (direct Meta)
 *   WHATSAPP_SERVER_URL / WHATSAPP_SERVER_SECRET      (Node server)
 *   WHATSAPP_ORDER_TEMPLATE_NAME (default: order_confirmation)
 *   WHATSAPP_ORDER_TEMPLATE_LANG (default: en)
 */

const GRAPH_VERSION = "v21.0";

/** Normalize PK / local phones to digits with country code (e.g. 923001234567). */
export function normalizeWhatsAppPhone(phone?: string) {
  let digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("3")) digits = `92${digits}`;
  return digits;
}

export type OrderConfirmationInput = {
  phone: string;
  fullName: string;
  orderId: string;
  total: number;
};

async function sendViaNodeServer(input: OrderConfirmationInput) {
  const baseUrl = process.env.WHATSAPP_SERVER_URL?.trim().replace(/\/$/, "");
  const secret = process.env.WHATSAPP_SERVER_SECRET?.trim();
  if (!baseUrl || !secret) {
    return { sent: false, reason: "server_env_missing" as const };
  }

  try {
    const res = await fetch(`${baseUrl}/send`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        phone: input.phone,
        fullName: input.fullName,
        orderId: input.orderId,
        total: input.total,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      reason?: string;
      detail?: string;
      messageId?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        sent: false,
        reason: (data.reason || "api_error") as string,
        detail: data.detail || `HTTP ${res.status}`,
      };
    }

    return {
      sent: true,
      reason: "ok" as const,
      messageId: data.messageId || "",
    };
  } catch (error) {
    console.error("WhatsApp Node server request failed:", error);
    return { sent: false, reason: "exception" as const };
  }
}

async function sendViaMetaDirect(input: OrderConfirmationInput) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const templateName =
    process.env.WHATSAPP_ORDER_TEMPLATE_NAME?.trim() || "order_confirmation";
  const languageCode =
    process.env.WHATSAPP_ORDER_TEMPLATE_LANG?.trim() || "en";

  if (!token || !phoneNumberId) {
    return { sent: false, reason: "env_missing" as const };
  }

  const to = normalizeWhatsAppPhone(input.phone);
  if (!to || to.length < 11) {
    return { sent: false, reason: "invalid_phone" as const };
  }

  const customerName = (input.fullName || "Customer").trim().slice(0, 60);
  const orderIdShort = input.orderId.slice(0, 36);
  const totalText = `Rs ${input.total}`;

  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: templateName,
          language: { code: languageCode },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: customerName },
                { type: "text", text: orderIdShort },
                { type: "text", text: totalText },
              ],
            },
          ],
        },
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      error?: { message?: string; code?: number };
      messages?: { id?: string }[];
    };

    if (!res.ok) {
      console.error("WhatsApp Cloud API error:", data.error || data);
      return {
        sent: false,
        reason: "api_error" as const,
        detail: data.error?.message || `HTTP ${res.status}`,
      };
    }

    return {
      sent: true,
      reason: "ok" as const,
      messageId: data.messages?.[0]?.id || "",
    };
  } catch (error) {
    console.error("WhatsApp Cloud API request failed:", error);
    return { sent: false, reason: "exception" as const };
  }
}

export async function sendWhatsAppOrderConfirmation(
  input: OrderConfirmationInput,
) {
  if (process.env.WHATSAPP_SERVER_URL?.trim()) {
    return sendViaNodeServer(input);
  }
  return sendViaMetaDirect(input);
}
