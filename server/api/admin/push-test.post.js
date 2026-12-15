// The admin's test notification to one phone (/admin, "App notifications", a phone's "Test"):
// POST /api/admin/push-test { device: <id from /api/admin/push-devices> } -> { configured, outcome }.
// outcome: "sent", "gone" (the phone no longer has the app: forgotten), "missing" (no such phone) or an error's name.
import { openChatDb } from "../../chat/db";
import { getSender, sendsForReal } from "../../push/sender.js";
import { deleteDevice, deviceById } from "../../push/store.js";

const allow = createRateLimit(20, 10 * 60 * 1000);
const WORDS = {
  "pt-BR": { title: "BRjogando: teste", body: "As notificações estão funcionando." },
  en: { title: "BRjogando: test", body: "Notifications are working." },
};

export default defineEventHandler(async (event) => {
  requireAdmin(event);
  if (!allow("push-test")) throw createError({ statusCode: 429, statusMessage: "Too many tests" });
  const id = Number((await readBody(event).catch(() => null))?.device);
  if (!Number.isSafeInteger(id) || id <= 0) throw createError({ statusCode: 400, statusMessage: "Which phone?" });
  const config = useRuntimeConfig(event);
  const db = openChatDb(config.chatDbPath);
  const device = deviceById(db, id);
  const send = getSender(config);
  if (!device) return { configured: sendsForReal(config), outcome: "missing" };
  if (!send) return { configured: false, outcome: "not-configured" };
  // No match in its data: the app shows it and offers nothing to open.
  const outcome = await send(device.address, { ...(WORDS[device.locale] || WORDS["pt-BR"]), ttl: 5 * 60, tag: "test", data: { test: "1" } });
  if (outcome === "gone") deleteDevice(db, device.address);
  console.info(`[push] admin test to device ${id}: ${outcome}`);
  return { configured: sendsForReal(config), outcome };
});
