// The Brazilian teams with a match in the last months or coming up, for /times (pages/times/index.vue):
// GET /api/teams -> { teams: [{ id, slug, path, name, acronym, image_url, location, game, live, next, rank }] }
//
// From memory and SQLite, never PandaScore. Put together at most once a minute.
import { getList } from "../../live/matches";
import { ACTIVE_MS, listBrazilianTeams } from "../../live/teams";
import { rankOf } from "../../live/csRanking";

const CACHE_MS = 60 * 1000;
let cache = { at: 0, teams: [] };

function listTeams() {
  const live = new Set();
  const next = new Map(); // team id -> its next match's time
  const teamIds = (match) => (match.opponents || []).filter((o) => o.type !== "Player").map((o) => o.opponent?.id);
  for (const match of getList("running")) for (const id of teamIds(match)) live.add(id);
  for (const match of getList("upcoming")) for (const id of teamIds(match)) if (!next.has(id)) next.set(id, match.begin_at || match.scheduled_at);
  return listBrazilianTeams(Date.now() - ACTIVE_MS).map((team) => ({
    id: team.id,
    slug: team.slug,
    path: team.path,
    name: team.name,
    acronym: team.acronym,
    image_url: team.image_url,
    location: team.location,
    game: team.videogame.slug,
    gameName: team.videogame.name,
    live: live.has(team.id),
    next: next.get(team.id) || null,
    rank: team.videogame.slug === "cs-go" ? rankOf({ name: team.name, players: team.players?.map((p) => p.name) })?.rank ?? null : null,
  }));
}

export default defineEventHandler((event) => {
  if (Date.now() - cache.at >= CACHE_MS) cache = { at: Date.now(), teams: listTeams() };
  setHeader(event, "cache-control", "public, max-age=60");
  return { teams: cache.teams };
});
