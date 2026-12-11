// The admin's links for one match's modal: GET /api/matches/<match id>/links?league=<league id>
import { linksForMatch } from "../../../match-links";
import { parseId } from "../../../match-posts";

export default defineEventHandler((event) => {
  const id = parseId(getRouterParam(event, "id"));
  if (!id) throw createError({ statusCode: 400, statusMessage: "Invalid match id" });
  const leagueId = parseId(getQuery(event).league);
  return { links: linksForMatch(id, leagueId).map(({ id: linkId, label, url }) => ({ id: linkId, label, url })) };
});
