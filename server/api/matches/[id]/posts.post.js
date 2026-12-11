// A visitor adds an X post to a match from the modal ("The buzz on X"): POST /api/matches/<id>/posts { url }
// Only posts from verified accounts are accepted (see checkVerified in server/match-posts.js).
// The admin can remove any of them in /admin.
import { addPost, checkVerified, countVisitorPosts, hasPost, parseId, parsePostUrl } from "../../../match-posts";
import { requestClientInfo } from "../../../chat/client-info";
import { findUserByToken } from "../../../chat/db";

// Each visitor (IP) may add ADDS_PER_WINDOW posts per WINDOW_MS; a match takes MAX_VISITOR_POSTS.
const ADDS_PER_WINDOW = 5;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_VISITOR_POSTS = 30;
const allow = createRateLimit(ADDS_PER_WINDOW, WINDOW_MS);

// Errors carry a code the modal turns into a message (i18n match.addPostErrors.<code>).
const fail = (statusCode, code) => createError({ statusCode, statusMessage: code, data: { code } });

export default defineEventHandler(async (event) => {
  const matchId = parseId(getRouterParam(event, "id"));
  if (!matchId) throw fail(400, "invalidMatch");
  const body = await readBody(event);
  const parsed = parsePostUrl(body?.url);
  if (!parsed) throw fail(400, "invalidUrl");
  if (hasPost(matchId, parsed.tweetId)) throw fail(409, "duplicate");
  if (countVisitorPosts(matchId) >= MAX_VISITOR_POSTS) throw fail(429, "matchFull");

  const client = requestClientInfo(event, useRuntimeConfig(event).chatClientIpHeader);
  if (!allow(client.ip || "unknown")) throw fail(429, "rateLimited");

  const verified = await checkVerified(parsed.tweetId);
  if (verified == null) throw fail(422, "unreadable");
  // 422, not 403: some proxies and CDNs replace 403 responses with their own error page, which would
  // hide our message.
  if (!verified) throw fail(422, "notVerified");

  // The modal sends the visitor's chat token, when they have a nickname, so the post is tied to it.
  const chatUser = findUserByToken(getHeader(event, "x-chat-token"));
  const post = await addPost(matchId, parsed, { addedBy: "visitor", verified: true, client, chatUser });
  if (!post) throw fail(409, "duplicate");
  return { post };
});
