// What a match's page (/partida/<id>) shows beyond the match itself, and whether it's indexed:
// GET /api/matches/<id>/page -> { indexable, lineups: [team, team] | null, posts: [...] }
//
// Never asks PandaScore for lineups: they come from the archive (the squads when the match was played) or the roster cache
// (loaded by the live job or a visitor's modal). Posts are the public fields only, as in the modal.
import { listPosts, parseId } from "../../../match-posts";
import { findMatch } from "../../../live/lookup";
import { isIndexable } from "../../../live/archive";
import { peekRosters } from "../../../live/rosters";

// The whole active roster: PandaScore lists coaches as active players with no role (FURIA's guerri),
// so cutting at five would drop a player. Hence "squads" on the page, not "starting lineups".
const LINEUP_MAX = 10;

const lineupOf = (team) => {
  if (!team) return null;
  const active = (team.players || []).filter((player) => player.active);
  const players = (active.length ? active : team.players || []).slice(0, LINEUP_MAX);
  return {
    id: team.id,
    name: team.name,
    players: players.map((p) => ({ id: p.id, name: p.name, firstName: p.first_name, lastName: p.last_name, nationality: p.nationality, role: p.role })),
  };
};

export default defineEventHandler(async (event) => {
  const id = parseId(getRouterParam(event, "id"));
  if (!id) throw createError({ statusCode: 400, statusMessage: "Invalid match id" });
  let match;
  try {
    match = await findMatch(id);
  } catch (error) {
    if (error.status === 404) throw createError({ statusCode: 404, statusMessage: "Match not found" });
    throw createError({ statusCode: 502, statusMessage: "Could not load match" });
  }
  const teams = match.lineups || peekRosters(match);
  const lineups = teams ? teams.map(lineupOf) : null;
  const posts = await listPosts(id).catch(() => []);
  return {
    indexable: isIndexable({ brazilian: match.brazilian, lineups, postCount: posts.length }),
    lineups: lineups?.some((team) => team?.players.length) ? lineups : null,
    posts: posts.map(({ url, author, text, postedLabel }) => ({ url, author, text, postedLabel })),
  };
});
