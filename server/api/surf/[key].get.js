// One surf event, for its page (/surfe/<key>): GET /api/surf/<key> -> the home page's summary plus every heat read
// (divisions: [{ id, name, status, rounds, heats }]). From memory (server/surf/surf.js); 404 for an unknown key.
import { surfEvent } from "../../surf/surf";

export default defineEventHandler((event) => {
  const key = String(getRouterParam(event, "key") || "");
  const found = /^[a-z0-9-]{3,120}$/.test(key) ? surfEvent(key) : null;
  if (!found) throw createError({ statusCode: 404, statusMessage: "Event not found" });
  setHeader(event, "cache-control", "public, max-age=30");
  return found;
});
