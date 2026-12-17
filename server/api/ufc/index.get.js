// UFC for the home page and /ufc: GET /api/ufc -> { strip, upcoming, recent }, events with only their Brazilians' bouts.
// From memory (server/ufc/ufc.js), never a request to Wikipedia or UFCalendar.
import { ufcOverview } from "../../ufc/ufc";

export default defineEventHandler((event) => {
  const demo = import.meta.dev ? String(getQuery(event).demo || "") : "";
  setHeader(event, "cache-control", demo ? "no-store" : "public, max-age=30");
  return ufcOverview({ demo });
});
