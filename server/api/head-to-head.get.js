// The last finished matches between two teams, or two players in one-on-one games (StarCraft), for
// the match modal:
// GET /api/head-to-head?a=<id>&b=<id>[&kind=player]
//
// One PandaScore request per pair (a's finished matches against b), cached for an hour, so it stays
// far below the free plan's 1,000 requests per hour. Player ids and team ids are different id spaces:
// asking /teams/<player id> answers 404, hence kind.
import { parseId } from "../match-posts";
import { isFightingId } from "#shared/utils/fighting";
import { fightingHeadToHead } from "../live/fighting";

const CACHE_MS = 60 * 60 * 1000;
const MAX_ENTRIES = 2000;
const LIMIT = 5;
const cache = new Map(); // "a:b" (sorted) -> { at, data } or { at, promise }

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const [a, b] = [parseId(query.a), parseId(query.b)].sort((x, y) => x - y);
  if (!a || !b || a === b) throw createError({ statusCode: 400, statusMessage: "Two different ids are needed" });
  const kind = query.kind === "player" ? "players" : "teams";

  const key = `${kind}:${a}:${b}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return { matches: await (hit.data ?? hit.promise) };

  const promise = fetchHeadToHead(kind, a, b);
  cache.set(key, { at: Date.now(), promise });
  try {
    const matches = await promise;
    cache.set(key, { at: Date.now(), data: matches });
    if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
    setHeader(event, "cache-control", "public, max-age=600");
    return { matches };
  } catch (error) {
    cache.delete(key);
    console.warn(`[head-to-head] ${key}: ${error.message}`);
    throw createError({ statusCode: 502, statusMessage: "Could not load head-to-head" });
  }
});

async function fetchHeadToHead(kind, a, b) {
  // Fighting games: start.gg knows who played whom.
  const list = isFightingId(a) && isFightingId(b) ? await fightingHeadToHead(a, b, LIMIT) : await pandascore(
    `/${kind}/${a}/matches?filter[opponent_id]=${b}&filter[status]=finished&sort=-begin_at&per_page=${LIMIT}`
  ).catch((error) => {
    // An id PandaScore doesn't know (404) just means no meetings to show; cache that too.
    if (error.status === 404) return [];
    throw error;
  });
  // Only what the modal shows.
  return list.map((match) => ({
    id: match.id,
    beginAt: match.begin_at || match.scheduled_at,
    league: match.league?.name || null,
    serie: match.serie?.full_name || match.serie?.name || null,
    tournament: match.tournament?.name || null,
    winnerId: match.winner_id,
    forfeit: !!match.forfeit,
    scores: Object.fromEntries((match.results || []).map((result) => [result.team_id ?? result.player_id, result.score])),
  }));
}
