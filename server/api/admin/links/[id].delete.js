// Removes a link: DELETE /api/admin/links/<link id>
import { deleteLink } from "../../../match-links";
import { parseId } from "../../../match-posts";

export default defineEventHandler((event) => {
  requireAdmin(event);
  const id = parseId(getRouterParam(event, "id"));
  if (!id || !deleteLink(id)) throw createError({ statusCode: 404, statusMessage: "Link not found" });
  return { ok: true };
});
