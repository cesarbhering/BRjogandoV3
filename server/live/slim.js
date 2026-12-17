// A match with only what the lists of the game and team pages show (cards, agenda, results, viewer counts).
// The page's HTML carries this payload, so the rest (games, detailed fields) is left out: the modal loads
// the full match when one is opened (/api/matches/<id>).
const pick = (object, keys) => (object ? Object.fromEntries(keys.filter((k) => object[k] !== undefined).map((k) => [k, object[k]])) : object);
export const slim = (m) => ({
  ...pick(m, ["id", "name", "status", "begin_at", "scheduled_at", "original_scheduled_at", "rescheduled", "end_at", "modified_at",
    "number_of_games", "match_type", "forfeit", "draw", "winner_id", "results", "brazilian"]),
  videogame: pick(m.videogame, ["id", "name", "slug"]),
  league: pick(m.league, ["id", "name", "image_url"]),
  serie: pick(m.serie, ["id", "name", "full_name"]),
  tournament: pick(m.tournament, ["id", "name", "tier", "type", "country"]),
  opponents: (m.opponents || []).map((o) => ({ type: o.type, opponent: pick(o.opponent, ["id", "name", "acronym", "image_url", "location", "nationality"]) })),
  ...(m.source ? { source: m.source } : {}),
  streams_list: (m.streams_list || []).map((s) => pick(s, ["raw_url", "name", "language", "official", "main"])),
});

// What leaves the server of a match and of its squads (/api/matches, /api/matches/<id>, /api/rosters, and through them
// the home and match pages' HTML): only what a screen reads, never PandaScore's objects as they came. The lists, the
// archive and the jobs keep the whole objects.
//
//   - A screen that needs another field: add it here, or it will be missing in the browser.
//   - Taking one out: the phone app's builds already installed read these too (4, 5 and 6: 18b359d, e1c9662, 4bcf5ab).
//     tournament_id, for one, is what shows their "road to the title". Check those commits first.
const MATCH = ["id", "name", "status", "begin_at", "scheduled_at", "original_scheduled_at", "rescheduled", "end_at", "modified_at",
  "number_of_games", "forfeit", "draw", "winner_id", "game_advantage", "tournament_id", "brazilian"];
const OPPONENT = ["id", "name", "acronym", "slug", "image_url", "location", "nationality"];
const PLAYER = ["id", "name", "first_name", "last_name", "nationality", "age", "role", "active", "image_url"];
const PLAYED = new Set(["running", "finished"]);

// "Game 2/3" on live cards, and the tabs of "game by game". Games not played yet say nothing.
const publicGame = (game) => ({
  ...pick(game, ["position", "status", "length"]),
  ...(game.winner?.id ? { winner: { id: game.winner.id } } : {}),
});

/** A team with its players, as the modal's lineups read it. */
export const publicRoster = (team) =>
  team
    ? {
        ...pick(team, ["id", "name"]),
        // modified_at: only its day, which orders a squad with too many players (useMatchDetails).
        players: (team.players || []).map((player) => ({
          ...pick(player, PLAYER),
          ...(player.modified_at ? { modified_at: String(player.modified_at).slice(0, 10) } : {}),
        })),
      }
    : null;

export const publicMatch = (m) => ({
  ...pick(m, MATCH),
  videogame: pick(m.videogame, ["id", "name", "slug"]),
  league: pick(m.league, ["id", "name", "image_url", "url"]),
  serie: pick(m.serie, ["name", "full_name", "begin_at", "end_at"]),
  tournament: pick(m.tournament, ["id", "name", "tier", "type", "country", "region", "prizepool", "begin_at", "end_at"]),
  opponents: (m.opponents || []).map((o) => ({ type: o.type, opponent: pick(o.opponent, OPPONENT) })),
  results: (m.results || []).map((r) => pick(r, ["team_id", "player_id", "score"])),
  games: (m.games || []).filter((game) => PLAYED.has(game.status)).map(publicGame),
  streams_list: (m.streams_list || []).map((s) => pick(s, ["raw_url", "name", "language", "official", "main"])),
  ...(m.source ? { source: pick(m.source, ["name", "url"]) } : {}),
  ...(m.lineups ? { lineups: m.lineups.map(publicRoster) } : {}),
});
