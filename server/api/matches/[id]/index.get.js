// One match by id, for links that open the match modal (?match=<id>) and for the page's share tags:
// GET /api/matches/<PandaScore match id>
// From the live lists, or PandaScore cached for a minute (server/live/lookup.js), with only the fields
// the screens read (publicMatch, server/live/slim.js).
import { parseId } from "../../../match-posts";
import { findMatch } from "../../../live/lookup";
import { publicMatch } from "../../../live/slim";

export default defineEventHandler(async (event) => {
  const id = parseId(getRouterParam(event, "id"));
  if (!id) throw createError({ statusCode: 400, statusMessage: "Invalid match id" });
  try {
    return { data: publicMatch(await findMatch(id)) };
  } catch (error) {
    if (error.status === 404) throw createError({ statusCode: 404, statusMessage: "Match not found" });
    throw createError({ statusCode: 502, statusMessage: "Could not load match" });
  }
});
