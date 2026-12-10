// A player's profile and last finished matches, for the player modal (app/components/modals/PlayerCard.vue):
// GET /api/players/<PandaScore player id>
//
// Two PandaScore requests per player (profile + matches), cached for an hour. The free plan has no
// per-player statistics, and for some games (Call of Duty, for one) it refuses a player's match list
// too; then the player's current team's matches are used instead (matchesSource: "team").
import { parseId } from "../../match-posts";

const CACHE_MS = 60 * 60 * 1000;
const MAX_ENTRIES = 2000;
const RECENT = 5;
const cache = new Map(); // player id -> { at, data }

export default defineEventHandler(async (event) => {
  const id = parseId(getRouterParam(event, "id"));
  if (!id) throw createError({ statusCode: 400, statusMessage: "Invalid player id" });

  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;

  const token = useRuntimeConfig(event).pandascoreToken || process.env.API_PANDASCORE_TOKEN;
  if (!token) throw createError({ statusCode: 503, statusMessage: "No PandaScore token" });
  const get = async (path) => {
    const response = await fetch(`https://api.pandascore.co${path}`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404) throw createError({ statusCode: 404, statusMessage: "Player not found" });
    if (!response.ok) throw createError({ statusCode: 502, statusMessage: `PandaScore HTTP ${response.status}` });
    return response.json();
  };

  const recent = `filter[status]=finished&sort=-begin_at&per_page=${RECENT}`;
  const [profile, playerMatches] = await Promise.all([
    get(`/players/${id}`),
    get(`/players/${id}/matches?${recent}`).catch(() => null),
  ]);

  const team = profile.current_team;
  let matches = playerMatches || [];
  let matchesSource = "player";
  if (!playerMatches && team?.id) {
    matches = (await get(`/teams/${team.id}/matches?${recent}`).catch(() => null)) || [];
    matchesSource = "team";
  }
  const data = {
    player: {
      id: profile.id,
      name: profile.name,
      firstName: profile.first_name?.trim() || null,
      lastName: profile.last_name?.trim() || null,
      nationality: profile.nationality,
      age: profile.age ?? null,
      birthday: profile.birthday ?? null,
      role: profile.role,
      active: profile.active,
      imageUrl: profile.image_url,
      videogame: profile.current_videogame ? { name: profile.current_videogame.name, slug: profile.current_videogame.slug } : null,
      team: team ? { id: team.id, name: team.name, acronym: team.acronym, imageUrl: team.image_url, location: team.location } : null,
    },
    matchesSource,
    matches: matches.map((match) => {
      const opponents = (match.opponents || []).map(({ opponent }) => ({
        id: opponent.id,
        name: opponent.name,
        acronym: opponent.acronym,
        imageUrl: opponent.image_url,
        location: opponent.location,
      }));
      return {
        id: match.id,
        beginAt: match.begin_at || match.scheduled_at,
        league: match.league?.name || null,
        serie: match.serie?.full_name || match.serie?.name || null,
        opponents,
        scores: Object.fromEntries((match.results || []).map((result) => [result.team_id, result.score])),
        winnerId: match.winner_id,
        // The team the player played for, when it is their current one (PandaScore doesn't say
        // which side a player was on in older matches).
        teamId: team && opponents.some((o) => o.id === team.id) ? team.id : null,
      };
    }),
  };

  cache.set(id, { at: Date.now(), data });
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
  return data;
});
