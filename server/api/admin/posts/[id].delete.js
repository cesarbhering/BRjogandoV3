// Removes a post from its match: DELETE /api/admin/posts/<post id>
import { deletePost, parseId } from "../../../match-posts";

export default defineEventHandler((event) => {
  requireAdmin(event);
  const id = parseId(getRouterParam(event, "id"));
  if (!id || !deletePost(id)) throw createError({ statusCode: 404, statusMessage: "Post not found" });
  return { ok: true };
});
