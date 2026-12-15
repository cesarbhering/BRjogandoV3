// Surf for the home page: GET /api/surf -> { live: [event], upcoming: [event] } (server/surf/surf.js, from memory).
// An event: { key, name, start, end, location, stop, state, call, brazilians, heats, source }.
import { surfOverview } from "../../surf/surf";

export default defineEventHandler((event) => {
  setHeader(event, "cache-control", "public, max-age=30");
  return surfOverview();
});
