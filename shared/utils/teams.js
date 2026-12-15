// A team's page address: /times/<game>/<team>, e.g. /times/cs2/furia (owner, 2026-12-15: the game and the name, as people
// search for them). Worked out from what every match already has (the game's slug, the team's name), so links go
// straight there, in the browser and on the server alike. PandaScore has one team per organisation and game: FURIA's
// Counter-Strike and Valorant teams are /times/cs2/furia and /times/valorant/furia.
//
// The server keeps every address a team has had (server/live/teams.js, table team_slugs), so a renamed team's old
// address, and the older /times/<PandaScore slug>, still lead to it.
import { FEATURED_GAMES, findGame } from "./games.js";

const BY_SEGMENT = new Map(FEATURED_GAMES.map((game) => [game.teams, game]));

/** The game's part of a team address: our short name for a featured game, else its slug (games without a page). */
export const teamGameSegment = (videogameSlug) => findGame(videogameSlug)?.teams || videogameSlug || "outros";

/** The featured game of a team address's first part, or null. */
export const findGameBySegment = (segment) => BY_SEGMENT.get(segment) || null;

// Words that say nothing about which team it is: PandaScore calls FURIA "FURIA" in one game and "FURIA Esports" in
// others, and people search for "furia". Only at the ends, and never all of the name.
const GENERIC_END = /-(e-?sports?|gaming|gg|team|clan)$/;
const GENERIC_START = /^team-/;

/** "FURIA Esports" -> "furia", "paiN Gaming" -> "pain", "Team Liquid" -> "liquid"; "" for a name with no Latin letters or digits. */
export function teamNameSlug(name) {
  const full = String(name || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
  const short = full.replace(GENERIC_END, "").replace(GENERIC_START, "");
  return short || full;
}

/** The team's page, before the language prefix. slug: PandaScore's, for a name that gives no address of its own. Null without either. */
export function teamPath({ name, slug }, videogameSlug) {
  const part = teamNameSlug(name) || slug;
  return part ? `/times/${teamGameSegment(videogameSlug)}/${part}` : null;
}

/** The key of a team address in team_slugs ("cs2/furia"); PandaScore's slugs have no "/", so the two never mix. */
export const teamPathKey = (game, team) => `${game}/${team}`;
