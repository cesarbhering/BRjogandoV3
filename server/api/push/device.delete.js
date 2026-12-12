// The app turns its notifications off and everything about the device is deleted: DELETE /api/push/device { address }
import { openChatDb } from "../../chat/db";
import { deleteDevice } from "../../push/store.js";
import { parseAddress } from "../../push/validate.js";

export default defineEventHandler(async (event) => {
  const address = parseAddress((await readBody(event).catch(() => null))?.address);
  if (!address) throw createError({ statusCode: 400, statusMessage: "Invalid address" });
  deleteDevice(openChatDb(useRuntimeConfig(event).chatDbPath), address); // the same answer when there was none
  return { ok: true };
});
