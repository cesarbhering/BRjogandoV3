// Viewers of the live matches' streams: GET /api/viewers -> { counts: { "twitch:gaules": 12345 }, updatedAt }
// From memory (server/live/viewers.js updates it once a minute); never calls a platform.
import { getViewers } from "../live/viewers";

export default defineEventHandler((event) => {
  setHeader(event, "cache-control", "public, max-age=30");
  return getViewers();
});
