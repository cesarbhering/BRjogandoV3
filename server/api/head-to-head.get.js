// The last finished matches between two teams, for the match modal:
// GET /api/head-to-head?a=<team id>&b=<team id>
//
// One PandaScore request per pair (team a's finished matches against team b), cached for an hour,
// so it stays far below the free plan's 1,000 requests per hour.
import { parseId } from "../match-posts";

const CACHE_MS = 60 * 60 * 1000;
const MAX_ENTRIES = 2000;
const LIMIT = 5;
const cache = new Map(); // "a:b" (sorted) -> { at, data } or { at, promise }

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const [a, b] = [parseId(query.a), parseId(query.b)].sort((x, y) => x - y);
  if (!a || !b || a === b) throw createError({ statusCode: 400, statusMessage: "Two different team ids are needed" });

  const key = `${a}:${b}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return { matches: await (hit.data ?? hit.promise) };

  const promise = fetchHeadToHead(a, b);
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

async function fetchHeadToHead(a, b) {
  const token = useRuntimeConfig().pandascoreToken || process.env.API_PANDASCORE_TOKEN;
  if (!token) throw new Error("No PandaScore token");
  const url =
    `https://api.pandascore.co/teams/${a}/matches?filter[opponent_id]=${b}` +
    `&filter[status]=finished&sort=-begin_at&per_page=${LIMIT}`;
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${token}`, accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`PandaScore HTTP ${response.status}`);
  const list = await response.json();
  // Only what the modal shows.
  return list.map((match) => ({
    id: match.id,
    beginAt: match.begin_at || match.scheduled_at,
    league: match.league?.name || null,
    serie: match.serie?.full_name || match.serie?.name || null,
    tournament: match.tournament?.name || null,
    winnerId: match.winner_id,
    forfeit: !!match.forfeit,
    scores: Object.fromEntries((match.results || []).map((result) => [result.team_id, result.score])),
  }));
}
