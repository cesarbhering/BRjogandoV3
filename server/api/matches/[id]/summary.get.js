// One match's result, game by game, for the stacked modal opened from "Head-to-head":
// GET /api/matches/<match id>/summary
//
// PandaScore's free plan has each game's winner, duration and times, but not maps or player stats
// (those endpoints answer 403). A finished match never changes, so it is cached for a day, and an
// archived one (server/live/archive.js) costs no request at all.
import { parseId } from "../../../match-posts";
import { isFightingId } from "#shared/utils/fighting";
import { getMetMatch } from "../../../live/fighting";
import { getArchivedMatch } from "../../../live/archive";
import { withGame } from "../../../live/game";

const FINISHED_CACHE_MS = 24 * 60 * 60 * 1000;
const OTHER_CACHE_MS = 5 * 60 * 1000;
const MAX_ENTRIES = 1000;
const cache = new Map(); // match id -> { at, ttl, data }

export default defineEventHandler(async (event) => {
  const id = parseId(getRouterParam(event, "id"));
  if (!id) throw createError({ statusCode: 400, statusMessage: "Invalid match id" });

  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < hit.ttl) return { match: hit.data };
  const archived = getArchivedMatch(id);
  if (archived) return { match: toSummary(archived) };

  const met = getMetMatch(id);
  if (met) return { match: toSummary(met) };
  if (isFightingId(id)) throw createError({ statusCode: 404, statusMessage: "Match not found" });
  const match = await pandascore(`/matches/${id}`).catch((error) => {
    if (error.status === 404) throw createError({ statusCode: 404, statusMessage: "Match not found" });
    throw createError({ statusCode: 502, statusMessage: `PandaScore: ${error.message}` });
  });

  const data = toSummary(withGame(match));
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
    scores: Object.fromEntries((match.results || []).map((result) => [result.team_id ?? result.player_id, result.score])),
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
