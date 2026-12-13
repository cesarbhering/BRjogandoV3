// Removes a stream: DELETE /api/admin/streams/<stream id>
import { deleteStream } from "../../../live/streams";
import { parseId } from "../../../match-posts";

export default defineEventHandler((event) => {
  requireAdmin(event);
  const id = parseId(getRouterParam(event, "id"));
  if (!id || !deleteStream(id)) throw createError({ statusCode: 404, statusMessage: "Stream not found" });
  return { ok: true };
});
