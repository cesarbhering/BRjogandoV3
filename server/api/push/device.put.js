// The app registers its device, or updates what it wants: PUT /api/push/device
// { address, previousAddress?, platform, locale, soon, live, result, follows: [{ type, id }], matches: [id], exceptions: [id] }
// Always the whole state. Knowing the address (long and random) is what allows changing it: no accounts.
import { openChatDb } from "../../chat/db";
import { requestClientInfo } from "../../chat/client-info";
import { saveDevice } from "../../push/store.js";
import { parseDevice } from "../../push/validate.js";

const MAX_BYTES = 64 * 1024;
// Mobile carriers put many phones behind one address, so the limit per IP is loose.
const allowIp = createRateLimit(300, 10 * 60 * 1000);
const allowDevice = createRateLimit(30, 60 * 1000);

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event);
  if (!allowIp(requestClientInfo(event, config.chatClientIpHeader).ip || "unknown")) throw createError({ statusCode: 429, statusMessage: "Too many requests" });
  const size = Number(getRequestHeader(event, "content-length"));
  if (!(size > 0 && size <= MAX_BYTES)) throw createError({ statusCode: 413, statusMessage: "Too large" });
  const device = parseDevice(await readBody(event).catch(() => null));
  if (!device) throw createError({ statusCode: 400, statusMessage: "Invalid device" });
  if (!allowDevice(device.address)) throw createError({ statusCode: 429, statusMessage: "Too many requests" });
  saveDevice(openChatDb(config.chatDbPath), device);
  return { ok: true };
});
