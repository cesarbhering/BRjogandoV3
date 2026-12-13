// A match game by game, with what PandaScore's free plan doesn't have: GET /api/matches/<id>/games[?wait=1]
// -> { games, live, heroes, pending, source }. live: the game being played, when there is one.
// Only Dota 2 for now (server/live/dota.js); any other game has none.
//
// Answers with what we have and looks for the rest in the background; wait=1 waits a few seconds for it
// (the browser; a server render never waits).
import { parseId } from "../../../match-posts";
import { getDotaGames, isDota } from "../../../live/dota";
import { findMatch } from "../../../live/lookup";

const WAIT_MS = 9000;

export default defineEventHandler(async (event) => {
  const id = parseId(getRouterParam(event, "id"));
  if (!id) throw createError({ statusCode: 400, statusMessage: "Invalid match id" });
  let match;
  try {
    match = await findMatch(id);
  } catch (error) {
    throw createError({ statusCode: error.status === 404 ? 404 : 502, statusMessage: "Could not load match" });
  }
  if (!isDota(match)) return { games: [], live: null, heroes: {}, pending: false, source: null };
  const details = await getDotaGames(match, getQuery(event).wait ? WAIT_MS : 0);
  setHeader(event, "cache-control", details.pending || match.status === "running" ? "no-store" : "public, max-age=60");
  return { ...details, source: { name: "OpenDota", url: "https://www.opendota.com/matches/" } };
});
