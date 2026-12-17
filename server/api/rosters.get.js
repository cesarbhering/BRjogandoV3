// Both teams of a match with their players, for the lineups in the match modal:
// GET /api/rosters?videogame=<id>&a=<team id>&b=<team id>
//
// Cached for an hour per pair (server/live/rosters.js). Answers { data: [teamA or null, teamB or null] }
// in the order asked, whatever order PandaScore used. Archived matches carry the lineup they were
// played with instead (match.lineups, server/live/archive.js), and the modal doesn't ask here.
// Teams and players have only the fields the screens read (publicRoster, server/live/slim.js).
import { parseId } from "../match-posts";
import { isFightingId } from "#shared/utils/fighting";
import { getRosters } from "../live/rosters";
import { publicRoster } from "../live/slim";

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const [videogame, a, b] = [parseId(query.videogame), parseId(query.a), parseId(query.b)];
  if (!videogame || !a || !b) throw createError({ statusCode: 400, statusMessage: "videogame, a and b are needed" });
  if (isFightingId(a) || isFightingId(b)) return { data: [null, null] }; // players, and not PandaScore's
  try {
    const data = await getRosters(videogame, a, b);
    setHeader(event, "cache-control", "public, max-age=600");
    return { data: data.map(publicRoster) };
  } catch (error) {
    console.warn(`[rosters] ${videogame}:${a}:${b}: ${error.message}`);
    throw createError({ statusCode: 502, statusMessage: "Could not load rosters" });
  }
});
