// Both teams of a match with their players, for the lineups in the match modal:
// GET /api/rosters?videogame=<id>&a=<team id>&b=<team id>
//
// One PandaScore request per pair, cached for an hour (rosters rarely change mid-day). Answers
// { data: [teamA or null, teamB or null] } in the order asked, whatever order PandaScore used.
import { parseId } from "../match-posts";

const CACHE_MS = 60 * 60 * 1000;
const MAX_ENTRIES = 2000;
const cache = new Map(); // "videogame:a:b" -> { at, promise }

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const [videogame, a, b] = [parseId(query.videogame), parseId(query.a), parseId(query.b)];
  if (!videogame || !a || !b) throw createError({ statusCode: 400, statusMessage: "videogame, a and b are needed" });

  const key = `${videogame}:${Math.min(a, b)}:${Math.max(a, b)}`;
  let hit = cache.get(key);
  if (!hit || Date.now() - hit.at >= CACHE_MS) {
    hit = { at: Date.now(), promise: pandascore(`/teams?filter[id]=${a},${b}&filter[videogame_id]=${videogame}&per_page=50`) };
    cache.set(key, hit);
    if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
  }
  try {
    const teams = await hit.promise;
    setHeader(event, "cache-control", "public, max-age=600");
    return { data: [a, b].map((id) => teams.find((team) => team.id === id) || null) };
  } catch (error) {
    cache.delete(key);
    console.warn(`[rosters] ${key}: ${error.message}`);
    throw createError({ statusCode: 502, statusMessage: "Could not load rosters" });
  }
});
