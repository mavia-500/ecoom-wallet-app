/**
 * Unofficial WhatsApp Web bot (Baileys v7) — NO Meta Cloud API.
 * Against WhatsApp rules; ban risk. Use a spare number.
 *
 * First run / after upgrade: delete the auth_info folder, then:
 *   npm start
 * Scan QR (WhatsApp → Linked Devices)
 */
import http from "node:http";
import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  Browsers,
} from "@whiskeysockets/baileys";
import NodeCache from "@cacheable/node-cache";
import qrcode from "qrcode-terminal";
import P from "pino";

const PORT = Number(process.env.PORT || 3100);
const SECRET = (process.env.WHATSAPP_BOT_SECRET || "change-me").trim();
// Site webhook that stores YES/NO/pending on the order (Amplify / Next.js).
const WEBHOOK_URL = (
  process.env.WHATSAPP_REPLY_WEBHOOK_URL ||
  "https://hilyahwallet-admin.vercel.app/api/whatsapp/incoming"
).trim();
// Admin cron jobs (WhatsApp queue + address checks) — no need to open admin panel.
const ADMIN_CRON_URL = (
  process.env.ADMIN_CRON_URL ||
  "https://hilyahwallet-admin.vercel.app/api/cron/jobs"
).trim();
const ADMIN_CRON_SECRET = (
  process.env.ADMIN_CRON_SECRET ||
  process.env.CRON_SECRET ||
  ""
).trim();
const ADMIN_CRON_INTERVAL_MS = Math.max(
  60_000,
  Number(process.env.ADMIN_CRON_INTERVAL_MS || 5 * 60_000) || 5 * 60_000,
);
// Override with AUTH_DIR on Oracle/VPS if you want a custom session path.
const AUTH_DIR = process.env.AUTH_DIR || "./auth_info";

const logger = P({ level: "silent" });
const msgRetryCounterCache = new NodeCache();

let sock = null;
let ready = false;

function normalizePhone(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("3")) digits = `92${digits}`;
  return digits;
}

async function startSocket() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    logger,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger),
    },
    browser: Browsers.windows("Chrome"),
    markOnlineOnConnect: false,
    syncFullHistory: false,
    msgRetryCounterCache,
    getMessage: async () => undefined,
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log("\nScan this QR with WhatsApp → Linked Devices:\n");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      ready = true;
      console.log("WhatsApp connected. Waiting for /send requests.");
    }

    if (connection === "close") {
      ready = false;
      const code = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = code !== DisconnectReason.loggedOut;
      console.log("Disconnected. code=", code, "reconnect=", shouldReconnect);
      if (shouldReconnect) {
        startSocket().catch((err) => console.error("Reconnect failed:", err));
      } else {
        console.log("Logged out. Delete auth_info and restart to scan QR again.");
      }
    }
  });

  // Capture customer replies (YES → confirmed, NO → cancelled, else → pending).
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    for (const msg of messages) {
      try {
        await handleIncomingReply(msg);
      } catch (err) {
        console.error("Reply handler error:", err?.message || err);
      }
    }
  });
}

function extractMessageText(msg) {
  const m = msg?.message;
  if (!m) return "";
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.buttonsResponseMessage?.selectedDisplayText ||
    m.templateButtonReplyMessage?.selectedDisplayText ||
    m.listResponseMessage?.title ||
    ""
  );
}

function phoneFromJid(jid) {
  if (!jid || jid.endsWith("@g.us") || jid === "status@broadcast") return "";
  // Linked ID (@lid) is not a phone — skip if no phone JID.
  if (String(jid).includes("@lid")) return "";
  const user = String(jid).split("@")[0] || "";
  return normalizePhone(user);
}

async function forwardReplyToSite({ phone, message }) {
  if (!WEBHOOK_URL) {
    console.warn("WHATSAPP_REPLY_WEBHOOK_URL not set; reply not forwarded.");
    return;
  }
  try {
    const res = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ phone, message }),
    });
    const data = await res.json().catch(() => ({}));
    console.log("Reply webhook:", res.status, data);
  } catch (err) {
    console.error("Reply webhook failed:", err?.message || err);
  }
}

async function handleIncomingReply(msg) {
  if (!msg || msg.key?.fromMe) return;
  if (msg.key?.remoteJid?.endsWith("@g.us")) return;

  const text = String(extractMessageText(msg) || "").trim();
  if (!text) return;

  // Prefer classic phone JID; some accounts use @lid — try remoteJidAlt if present.
  let phone =
    phoneFromJid(msg.key?.remoteJid) ||
    phoneFromJid(msg.key?.remoteJidAlt) ||
    phoneFromJid(msg.key?.participant);

  if (!phone) {
    console.warn("Incoming reply without resolvable phone JID:", msg.key?.remoteJid);
    return;
  }

  console.log("Incoming reply from", phone, "→", text);
  await forwardReplyToSite({ phone, message: text });
}

async function sendPlainText({ phone, message }) {
  if (!sock || !ready) {
    return { ok: false, reason: "not_connected" };
  }

  const to = normalizePhone(phone);
  if (!to || to.length < 11) {
    return { ok: false, reason: "invalid_phone", phone: String(phone || "") };
  }

  const text = String(message || "").trim();
  if (!text) {
    return { ok: false, reason: "empty_message", to };
  }

  // Prefer resolved WhatsApp JID (may be @lid on newer accounts).
  let jid = `${to}@s.whatsapp.net`;
  try {
    const checked = await sock.onWhatsApp(to);
    const match = Array.isArray(checked) ? checked[0] : null;
    if (match?.exists && match.jid) {
      jid = match.jid;
    } else if (match && match.exists === false) {
      console.warn("Number not on WhatsApp:", to);
      return { ok: false, reason: "not_on_whatsapp", to };
    }
  } catch (err) {
    console.warn("onWhatsApp check failed, trying direct JID:", err?.message || err);
  }

  console.log("Sending to", jid);
  await sock.sendMessage(jid, { text });
  return { ok: true, reason: "ok", to, jid };
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };

  if (req.method === "GET" && req.url === "/health") {
    return send(200, { ok: true, ready });
  }

  if (req.method === "POST" && req.url === "/send") {
    const auth = req.headers.authorization || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    if (!token || token !== SECRET) {
      return send(401, { ok: false, reason: "unauthorized" });
    }

    try {
      const body = await readJson(req);
      console.log("Incoming /send phone=", body?.phone);
      const result = await sendPlainText(body);
      return send(result.ok ? 200 : 503, result);
    } catch (err) {
      console.error("Send failed:", err?.message || err);
      return send(500, {
        ok: false,
        reason: "exception",
        detail: String(err?.message || err),
      });
    }
  }

  send(404, { ok: false, reason: "not_found" });
});

async function runAdminCronOnce() {
  if (!ADMIN_CRON_URL) return;
  const headers = { Accept: "application/json" };
  if (ADMIN_CRON_SECRET) {
    headers.Authorization = `Bearer ${ADMIN_CRON_SECRET}`;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55_000);
  try {
    const res = await fetch(ADMIN_CRON_URL, {
      method: "GET",
      headers,
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error(
        "Admin cron failed:",
        res.status,
        data?.message || data?.reason || "",
      );
      return;
    }
    console.log(
      "Admin cron ok:",
      `address=${data?.addressCheckedCount ?? "?"}`,
      `wa=${data?.confirmation?.sent ? "sent" : data?.confirmation?.reason || "?"}`,
      `track=${data?.tracking?.sent ? "sent" : data?.tracking?.reason || "?"}`,
    );
  } catch (err) {
    console.error("Admin cron error:", err?.message || err);
  } finally {
    clearTimeout(timer);
  }
}

function startAdminCronLoop() {
  if (!ADMIN_CRON_URL) {
    console.log("Admin cron disabled (ADMIN_CRON_URL empty).");
    return;
  }
  const mins = Math.round(ADMIN_CRON_INTERVAL_MS / 60_000);
  console.log(
    `Admin cron every ${mins} min →`,
    ADMIN_CRON_URL,
    ADMIN_CRON_SECRET ? "(auth on)" : "(no CRON_SECRET)",
  );
  // First run shortly after boot, then every interval.
  setTimeout(() => {
    runAdminCronOnce().catch(() => {});
  }, 15_000);
  setInterval(() => {
    runAdminCronOnce().catch(() => {});
  }, ADMIN_CRON_INTERVAL_MS);
}

await startSocket();
// Bind all interfaces so Amplify / public IP can reach the bot.
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Unofficial WhatsApp bot (Baileys 7) on http://0.0.0.0:${PORT}`);
  console.log("GET /health  POST /send");
  console.log("Reply webhook →", WEBHOOK_URL);
  console.log("If sends fail: delete auth_info, restart, and re-scan QR.");
  startAdminCronLoop();
});
