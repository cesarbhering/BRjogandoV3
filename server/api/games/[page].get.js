// One game's matches, for its page (/jogos/<page>, pages/jogos/[game].vue):
// GET /api/games/<page> -> { game, running, upcoming, past }
//
// running and upcoming come from the live lists (upcoming: the next UPCOMING_MAX); past joins the
// recent results in the lists with the archive (server/live/archive.js), newest first. From memory and
// SQLite, never PandaScore.
import { findGameByPage } from "#shared/utils/games";
import { getList } from "../../live/matches";
import { listArchivedByGame } from "../../live/archive";

const UPCOMING_MAX = 30;
const PAST_MAX = 15;
// What the lists on the page show (cards, agenda, results, viewer counts). The page's HTML carries
// this payload, so the rest (games, detailed fields) is left out: the modal loads the full match
// when one is opened (/api/matches/<id>).
const pick = (object, keys) => (object ? Object.fromEntries(keys.filter((k) => object[k] !== undefined).map((k) => [k, object[k]])) : object);
const slim = (m) => ({
  ...pick(m, ["id", "name", "status", "begin_at", "scheduled_at", "original_scheduled_at", "rescheduled", "end_at", "modified_at",
    "number_of_games", "match_type", "forfeit", "draw", "winner_id", "results", "brazilian"]),
  videogame: pick(m.videogame, ["id", "name", "slug"]),
  league: pick(m.league, ["id", "name", "image_url"]),
  serie: pick(m.serie, ["id", "name", "full_name"]),
  tournament: pick(m.tournament, ["id", "name", "tier", "type", "country"]),
  opponents: (m.opponents || []).map((o) => ({ type: o.type, opponent: pick(o.opponent, ["id", "name", "acronym", "image_url", "location", "nationality"]) })),
  streams_list: (m.streams_list || []).map((s) => pick(s, ["raw_url", "language", "official", "main"])),
});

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
    past: [...past.values()].sort((a, b) => endOf(b) - endOf(a)).slice(0, PAST_MAX).map(slim),
  };
});
