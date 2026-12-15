// The phones registered for notifications, for the admin's test (/admin, "App notifications"):
// GET /api/admin/push-devices -> { configured, total, devices: listDevices() }. Admin only; no whole address.
import { openChatDb } from "../../chat/db";
import { sendsForReal } from "../../push/sender.js";
import { countDevices, listDevices } from "../../push/store.js";

export default defineEventHandler((event) => {
  requireAdmin(event);
  const config = useRuntimeConfig(event);
  const db = openChatDb(config.chatDbPath);
  return { configured: sendsForReal(config), total: countDevices(db), devices: listDevices(db) };
});
