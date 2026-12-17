// One game's matches, for its page (/jogos/<page>, pages/jogos/[game].vue):
// GET /api/games/<page> -> { game, running, upcoming, past, tournaments? }
// tournaments: the coming ones, for fighting games, whose matches seldom have a time (server/live/fighting.js).
//
// running and upcoming come from the live lists (upcoming: the next UPCOMING_MAX); past joins the
// recent results in the lists with the archive (server/live/archive.js), newest first. From memory and
// SQLite, never PandaScore.
import { findGameByPage } from "#shared/utils/games";
import { getList } from "../../live/matches";
import { listArchivedByGame } from "../../live/archive";
import { slim } from "../../live/slim";
import { listTournaments } from "../../live/fighting";

const UPCOMING_MAX = 30;
const PAST_MAX = 15;

const endOf = (match) => Date.parse(match.end_at || match.begin_at || match.scheduled_at || 0) || 0;

export default defineEventHandler((event) => {
  const game = findGameByPage(getRouterParam(event, "page"));
  if (!game) throw createError({ statusCode: 404, statusMessage: "Game not found" });
  const ofGame = (occurrence) => getList(occurrence).filter((m) => m.videogame?.slug === game.slug);

  const past = new Map();
  for (const match of [...ofGame("past"), ...listArchivedByGame(game.slug, PAST_MAX)]) if (!past.has(match.id)) past.set(match.id, match);

  setHeader(event, "cache-control", "public, max-age=30");
  return {
    game: { slug: game.slug, page: game.page, name: game.name },
    running: ofGame("running").map(slim),
    upcoming: ofGame("upcoming").slice(0, UPCOMING_MAX).map(slim),
    ...(game.tournaments ? { tournaments: listTournaments(game.slug) } : {}),
    past: [...past.values()].sort((a, b) => endOf(b) - endOf(a)).slice(0, PAST_MAX).map(slim),
  };
});
