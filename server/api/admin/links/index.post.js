// Adds a link: POST /api/admin/links { scope: "match" | "league", targetId, label, url }
import { addLink, parseLabel, parseLinkUrl, SCOPES } from "../../../match-links";
import { parseId } from "../../../match-posts";

export default defineEventHandler(async (event) => {
  requireAdmin(event);
  const body = await readBody(event);
  const scope = SCOPES.includes(body?.scope) ? body.scope : null;
  const targetId = parseId(body?.targetId);
  const label = parseLabel(body?.label);
  const url = parseLinkUrl(body?.url);
  if (!scope || !targetId) throw createError({ statusCode: 400, statusMessage: "Invalid target" });
  if (!label) throw createError({ statusCode: 400, statusMessage: "Invalid label" });
  if (!url) throw createError({ statusCode: 400, statusMessage: "Invalid URL" });
  return { link: addLink({ scope, targetId, label, url }) };
});
