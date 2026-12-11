// X posts for one match's modal ("The buzz on X"): GET /api/matches/<match id>/posts
import { listPosts, parseId } from "../../../match-posts";

export default defineEventHandler(async (event) => {
  const id = parseId(getRouterParam(event, "id"));
  if (!id) throw createError({ statusCode: 400, statusMessage: "Invalid match id" });
  return { posts: await listPosts(id) };
});
