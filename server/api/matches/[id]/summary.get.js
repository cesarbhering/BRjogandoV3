// One match's result, game by game, for the stacked modal opened from "Head-to-head":
// GET /api/matches/<match id>/summary
//
// PandaScore's free plan has each game's winner, duration and times, but not maps or player stats
// (those endpoints answer 403). A finished match never changes, so it is cached for a day.
import { parseId } from "../../../match-posts";

const FINISHED_CACHE_MS = 24 * 60 * 60 * 1000;
const OTHER_CACHE_MS = 5 * 60 * 1000;
const MAX_ENTRIES = 1000;
const cache = new Map(); // match id -> { at, ttl, data }

export default defineEventHandler(async (event) => {
  const id = parseId(getRouterParam(event, "id"));
  if (!id) throw createError({ statusCode: 400, statusMessage: "Invalid match id" });

  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < hit.ttl) return { match: hit.data };

  const token = useRuntimeConfig(event).pandascoreToken || process.env.API_PANDASCORE_TOKEN;
  if (!token) throw createError({ statusCode: 503, statusMessage: "No PandaScore token" });
  const response = await fetch(`https://api.pandascore.co/matches/${id}`, {
    headers: { authorization: `Bearer ${token}`, accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!response) throw createError({ statusCode: 502, statusMessage: "PandaScore did not answer" });
  if (response.status === 404) throw createError({ statusCode: 404, statusMessage: "Match not found" });
  if (!response.ok) throw createError({ statusCode: 502, statusMessage: `PandaScore HTTP ${response.status}` });

  const data = toSummary(await response.json());
  cache.set(id, { at: Date.now(), ttl: data.status === "finished" ? FINISHED_CACHE_MS : OTHER_CACHE_MS, data });
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
  return { match: data };
});

function toSummary(match) {
  const tournament = match.tournament || {};
  return {
    id: match.id,
    status: match.status,
    beginAt: match.begin_at || match.scheduled_at,
    endAt: match.end_at,
    matchType: match.match_type,
    numberOfGames: match.number_of_games,
    forfeit: !!match.forfeit,
    draw: !!match.draw,
    winnerId: match.winner_id,
    videogame: { name: match.videogame?.name, slug: match.videogame?.slug },
    league: { name: match.league?.name, imageUrl: match.league?.image_url },
    serie: match.serie?.full_name || match.serie?.name || null,
    tournament: { name: tournament.name, tier: tournament.tier, prizepool: tournament.prizepool, region: tournament.region, type: tournament.type },
    opponents: (match.opponents || []).map(({ opponent }) => ({
      id: opponent.id,
      name: opponent.name,
      acronym: opponent.acronym,
      imageUrl: opponent.image_url,
      location: opponent.location,
    })),
    scores: Object.fromEntries((match.results || []).map((result) => [result.team_id, result.score])),
    games: (match.games || [])
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((game) => ({
        position: game.position,
        status: game.status,
        winnerId: game.winner?.id ?? null,
        length: game.length,
        forfeit: !!game.forfeit,
      })),
  };
}
