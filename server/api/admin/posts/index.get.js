// Posts for the matches the admin panel lists: GET /api/admin/posts?matches=1,2,3
import { listPostsByMatch, parseId } from "../../../match-posts";

export default defineEventHandler((event) => {
  requireAdmin(event);
  const ids = String(getQuery(event).matches || "")
    .split(",")
    .map(parseId)
    .filter(Boolean)
    .slice(0, 500);
  return { posts: listPostsByMatch(ids) };
});
