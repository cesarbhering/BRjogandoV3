// One UFC event with its whole card, for /ufc/<key>, the modal and the chat window (which asks by id):
// GET /api/ufc/<key or id>. From memory (server/ufc/ufc.js); 404 for one we don't list.
import { ufcEvent } from "../../ufc/ufc";

export default defineEventHandler((event) => {
  const key = String(getRouterParam(event, "key") || "");
  const demo = import.meta.dev ? String(getQuery(event).demo || "") : "";
  const found = /^[a-z0-9-]{1,80}$/.test(key) ? ufcEvent(key, { demo }) : null;
  if (!found) throw createError({ statusCode: 404, statusMessage: "Event not found" });
  setHeader(event, "cache-control", demo ? "no-store" : "public, max-age=30");
  return found;
});
