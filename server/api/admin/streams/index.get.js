// Streams added to the matches and leagues the admin panel lists: GET /api/admin/streams?matches=1,2&leagues=3,4
import { customStreams } from "../../../live/streams";
import { parseId } from "../../../match-posts";

const ids = (value) => String(value || "").split(",").map(parseId).filter(Boolean).slice(0, 500);

export default defineEventHandler((event) => {
  requireAdmin(event);
  const { matches, leagues } = getQuery(event);
  return { streams: customStreams(ids(matches), ids(leagues)) };
});
