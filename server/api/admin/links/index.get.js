// Links on the matches and leagues the admin panel lists: GET /api/admin/links?matches=1,2&leagues=3,4
import { linksFor } from "../../../match-links";
import { parseId } from "../../../match-posts";

const ids = (value) => String(value || "").split(",").map(parseId).filter(Boolean).slice(0, 500);

export default defineEventHandler((event) => {
  requireAdmin(event);
  const { matches, leagues } = getQuery(event);
  return { links: linksFor(ids(matches), ids(leagues)) };
});
