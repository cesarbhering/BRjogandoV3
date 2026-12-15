// The admin's test notification (/admin, "App notifications"): POST /api/admin/push-test -> { configured, devices,
// sent, gone, failed }. Sent only to devices that opened the app in the last RECENT_MS, so a test never reaches
// people who installed it and didn't ask: open the app on the phone, then press the button.
import { openChatDb } from "../../chat/db";
import { getSender, sendsForReal } from "../../push/sender.js";
import { deleteDevice, recentDevices } from "../../push/store.js";

const RECENT_MS = 15 * 60 * 1000;
const allow = createRateLimit(10, 10 * 60 * 1000);
const WORDS = {
  "pt-BR": { title: "BRjogando: teste", body: "As notificações estão funcionando." },
  en: { title: "BRjogando: test", body: "Notifications are working." },
};

export default defineEventHandler(async (event) => {
  requireAdmin(event);
  if (!allow("push-test")) throw createError({ statusCode: 429, statusMessage: "Too many tests" });
  const config = useRuntimeConfig(event);
  const send = getSender(config);
  const db = openChatDb(config.chatDbPath);
  const devices = recentDevices(db, Date.now() - RECENT_MS);
  const counts = { sent: 0, gone: 0, failed: 0 };
  for (const { address, locale } of send ? devices : []) {
    const words = WORDS[locale] || WORDS["pt-BR"];
    // No match in its data: the app shows it and offers nothing to open.
    const outcome = await send(address, { ...words, ttl: 5 * 60, tag: "test", data: { test: "1" } });
    if (outcome === "gone") deleteDevice(db, address);
    counts[outcome === "sent" || outcome === "gone" ? outcome : "failed"]++;
  }
  console.info(`[push] admin test: ${devices.length} devices, ${counts.sent} sent, ${counts.gone} gone, ${counts.failed} failed`);
  return { configured: sendsForReal(config), devices: devices.length, ...counts };
});
