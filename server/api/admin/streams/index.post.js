// Adds a stream: POST /api/admin/streams { scope: "match" | "league", targetId, url, language: "pt" | "en" | "es" }
import { addStream, customStreams, STREAM_LANGUAGES } from "../../../live/streams";
import { parseLinkUrl, SCOPES } from "../../../match-links";
import { parseId } from "../../../match-posts";

export default defineEventHandler(async (event) => {
  requireAdmin(event);
  const body = await readBody(event);
  const scope = SCOPES.includes(body?.scope) ? body.scope : null;
  const targetId = parseId(body?.targetId);
  const url = parseLinkUrl(body?.url);
  const language = STREAM_LANGUAGES.includes(body?.language) ? body.language : "pt";
  if (!scope || !targetId) throw createError({ statusCode: 400, statusMessage: "Invalid target" });
  if (!url) throw createError({ statusCode: 400, statusMessage: "Invalid URL" });
  const there = scope === "match" ? customStreams([targetId], []) : customStreams([], [targetId]);
  if (there.some((stream) => stream.url === url)) throw createError({ statusCode: 409, statusMessage: "Already added" });
  return { stream: addStream({ scope, targetId, url, language }) };
});
