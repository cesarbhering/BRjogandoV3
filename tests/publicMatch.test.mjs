// What the API hands out of PandaScore's objects (server/live/slim.js): the fields screens and the app's installed builds
// read, and nothing else.
import { test } from "node:test";
import assert from "node:assert/strict";
import { publicMatch, publicRoster } from "../server/live/slim.js";

const team = (id) => ({ id, name: `T${id}`, acronym: "T", slug: `t-${id}`, image_url: "i", location: "BR", modified_at: "x", dark_mode_image_url: "d" });
const raw = {
  id: 1, slug: "m", name: "Final: A vs B", status: "running", brazilian: true, modified_at: "2026-12-16T10:00:00Z",
  league_id: 2, serie_id: 3, tournament_id: 4, game_advantage: 10, detailed_stats: true, winner_type: "Team", winner: team(10),
  live: { supported: true, url: "wss://live.example/1" }, videogame_title: { id: 13 }, videogame_version: { name: "1" }, match_type: "best_of",
  league: { id: 2, name: "L", url: "u", image_url: "i", slug: "l", modified_at: "x" },
  serie: { id: 3, name: "S", full_name: "S 2026", begin_at: "b", end_at: "e", year: 2026, slug: "s" },
  tournament: { id: 4, name: "Playoffs", tier: "s", region: "SA", prizepool: "1", has_bracket: true, live_supported: true },
  opponents: [{ type: "Team", opponent: team(10) }, { type: "Team", opponent: team(11) }],
  results: [{ team_id: 10, score: 1 }, { team_id: 11, score: 0 }],
  games: [
    { id: 7, match_id: 1, position: 1, status: "finished", length: 1800, winner: { id: 10, type: "Team" }, complete: true },
    { id: 8, match_id: 1, position: 2, status: "running", length: null, winner: { id: null } },
    { id: 9, match_id: 1, position: 3, status: "not_started" },
  ],
  streams_list: [{ raw_url: "r", language: "pt", official: true, main: true, embed_url: "e" }],
};

test("none of PandaScore's internals", () => {
  const text = JSON.stringify(publicMatch(raw));
  for (const key of ["detailed_stats", "league_id", "serie_id", "winner_type", "videogame_title", "videogame_version", "match_type",
    "dark_mode_image_url", "live_supported", "has_bracket", "embed_url", "match_id", "complete", "year", "live"])
    assert.doesNotMatch(text, new RegExp(`"${key}":`), key);
  assert.doesNotMatch(text, /wss:/);
});

test("what's easy to take for unused, and isn't", () => {
  const match = publicMatch(raw);
  assert.equal(match.tournament_id, 4); // the app's builds 4 to 6 show "road to the title" only with it
  assert.equal(match.game_advantage, 10);
  assert.equal(match.modified_at, raw.modified_at); // the share image's version
  assert.equal(match.opponents[0].opponent.slug, "t-10"); // team page links
  assert.equal(match.serie.full_name, "S 2026");
  assert.deepEqual(match.games, [
    { position: 1, status: "finished", length: 1800, winner: { id: 10 } },
    { position: 2, status: "running", length: null },
  ]);
});

test("one-on-one games keep their players, start.gg its credit", () => {
  const match = publicMatch({ ...raw, results: [{ player_id: 5, score: 2 }], opponents: [{ type: "Player", opponent: { id: 5, name: "P", nationality: "BR" } }], source: { name: "start.gg", url: "u" } });
  assert.deepEqual(match.results, [{ player_id: 5, score: 2 }]);
  assert.equal(match.opponents[0].opponent.nationality, "BR");
  assert.deepEqual(match.source, { name: "start.gg", url: "u" });
});

test("squads: no birthdays, and only the day of an update", () => {
  const roster = publicRoster({ ...team(10), players: [{ id: 1, name: "p", birthday: "2001-02-03", age: 25, active: true, modified_at: "2026-12-01T10:20:30Z", slug: "p" }] });
  assert.deepEqual(roster, { id: 10, name: "T10", players: [{ id: 1, name: "p", age: 25, active: true, modified_at: "2026-12-01" }] });
  assert.deepEqual(publicMatch({ ...raw, lineups: [null, { id: 11, name: "B" }] }).lineups, [null, { id: 11, name: "B", players: [] }]);
});

test("nothing missing breaks it", () => {
  assert.deepEqual(publicMatch({ id: 2, league: null, serie: null }).opponents, []);
});
