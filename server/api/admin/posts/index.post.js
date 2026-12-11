// Attaches an X post to a match: POST /api/admin/posts { matchId, url }
import { addPost, parseId, parsePostUrl } from "../../../match-posts";
import { requestClientInfo } from "../../../chat/client-info";

export default defineEventHandler(async (event) => {
  requireAdmin(event);
  const body = await readBody(event);
  const matchId = parseId(body?.matchId);
  if (!matchId) throw createError({ statusCode: 400, statusMessage: "Invalid match id" });
  const parsed = parsePostUrl(body?.url);
  if (!parsed) throw createError({ statusCode: 400, statusMessage: "Not a link to an X post" });
  const client = requestClientInfo(event, useRuntimeConfig(event).chatClientIpHeader);
  const post = await addPost(matchId, parsed, { client });
  if (!post) throw createError({ statusCode: 409, statusMessage: "This post is already on the match" });
  return { post };
});
