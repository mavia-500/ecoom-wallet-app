/**
 * Calls the unofficial WhatsApp Web bot (whatsapp-bot/) — no Meta Cloud API.
 * Bot must be running separately (QR login once, then stay online).
 *
 * Env:
 *   WHATSAPP_BOT_URL     e.g. http://127.0.0.1:3100  (or public VPS URL)
 *   WHATSAPP_BOT_SECRET  shared Bearer token
 */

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
  /** Product titles for the confirmation message body. */
  productNames?: string[];
};

export function buildWhatsAppOrderMessage(input: OrderConfirmationInput) {
  const products =
    (input.productNames || []).map((n) => n.trim()).filter(Boolean).join(", ") ||
    "your items";

  return [
    `Assalam-o-Alaikum! 👋`,
    ``,
    `Hilyah se shopping karne ka bohat shukriya.`,
    ``,
    `Aap ka order ${products} = Rs ${input.total} receive ho gaya hai. `,
    ``,
    `Barah-e-karam apna order confirm karne ke liye `,
    `*YES*`,
    ` likh kar reply karein, taake hum aap ka parcel jald az jald dispatch kar sakein.`,
  ].join("\n");
}

export async function sendWhatsAppOrderConfirmation(
  input: OrderConfirmationInput,
) {
  const message = buildWhatsAppOrderMessage(input);
  const baseUrl = process.env.WHATSAPP_BOT_URL?.trim().replace(/\/$/, "");
  const secret = process.env.WHATSAPP_BOT_SECRET?.trim();

  if (!baseUrl || !secret) {
    return { sent: false, reason: "env_missing" as const, message };
  }

  const phone = normalizeWhatsAppPhone(input.phone);
  if (!phone || phone.length < 11) {
    return { sent: false, reason: "invalid_phone" as const, message };
  }

  try {
    const res = await fetch(`${baseUrl}/send`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        phone,
        message,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      reason?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        sent: false,
        reason: (data.reason || "api_error") as string,
        detail: `HTTP ${res.status}`,
        message,
      };
    }

    return { sent: true, reason: "ok" as const, message };
  } catch (error) {
    console.error("WhatsApp bot request failed:", error);
    return { sent: false, reason: "exception" as const, message };
  }
}
