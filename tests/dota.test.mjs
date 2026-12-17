// Dota 2: finding a series' games on OpenDota and what is kept of them. Run with npm test.
import test from "node:test";
import assert from "node:assert/strict";
import { addReading, findLiveGame, fromLeagueGames, leagueCandidates, toDetails } from "../server/live/dotaMatch.js";
import { findGames, gamesToFind } from "../server/live/gameMatch.js";

const at = (iso) => Date.parse(iso) / 1000;
const game = (position, begin, length, winner) => ({ position, status: "finished", begin_at: begin, length, winner: { id: winner } });
const match = {
  id: 1,
  opponents: [{ opponent: { id: 10, name: "1w Team", acronym: "1W" } }, { opponent: { id: 20, name: "Team Spirit", acronym: "TS" } }],
  games: [game(1, "2026-12-12T11:13:47Z", 2785, 20), game(2, "2026-12-12T12:32:53Z", 2429, 10), { position: 3, status: "not_started" }],
};
const pro = [
  { id: 101, start: at("2026-12-12T11:05:50Z"), seconds: 2785, teams: ["Team Spirit", "1win"] },
  { id: 102, start: at("2026-12-12T12:25:00Z"), seconds: 2429, teams: ["1win", null] },
  { id: 103, start: at("2026-12-12T12:30:00Z"), seconds: 2500, teams: ["1win", "Team Spirit"] },
  { id: 104, start: at("2026-12-10T11:13:47Z"), seconds: 2785, teams: ["Team Spirit", "1win"] },
];

test("games are found by length and start; others of the same teams aren't taken", () => {
  assert.equal(gamesToFind(match).length, 2);
  assert.deepEqual([...findGames(match, pro)], [[1, 101]]);
  // The second one's teams say nothing by themselves, but they are the first one's.
  const named = pro.map((p) => (p.id === 102 ? { ...p, teams: ["1win", "Team Spirit"] } : p));
  assert.deepEqual([...findGames(match, named)].sort(), [[1, 101], [2, 102]]);
});

test("the same length by chance, between other teams, isn't it", () => {
  assert.equal(findGames(match, [{ ...pro[0], teams: ["MODUS", "PuckChamp"] }]).size, 0);
  assert.equal(findGames(match, [{ ...pro[0], teams: [null, null] }]).size, 0);
});

const raw = (radiantWin) => ({
  match_id: 101,
  duration: 2785,
  radiant_win: radiantWin,
  radiant_score: 30,
  dire_score: 12,
  radiant_gold_adv: [0, 500, -200],
  picks_bans: [{ is_pick: false, hero_id: 7, team: 0, order: 0 }, { is_pick: false, hero_id: 8, team: 1, order: 1 }, { is_pick: true, hero_id: 9, team: 0, order: 2 }],
  players: Array.from({ length: 10 }, (_, i) => ({ name: `p${i}`, hero_id: i, isRadiant: i < 5, kills: i, deaths: 1, assists: 2, net_worth: 1000 * i })),
});

test("sides follow the match's order, and the winner tells who was Radiant", () => {
  const details = toDetails(raw(true), match.games[0], match); // Spirit (second) won as Radiant
  assert.deepEqual(details.sides.map((s) => [s.teamId, s.radiant, s.kills, s.bans]), [[10, false, 12, [8]], [20, true, 30, [7]]]);
  assert.deepEqual(details.gold, [0, -500, 200]);
  assert.equal(details.sides[1].players[0].name, "p4"); // richest first
  const other = toDetails(raw(false), match.games[0], match); // Spirit won as Dire
  assert.deepEqual(other.sides.map((s) => s.radiant), [true, false]);
  assert.deepEqual(other.gold, [0, 500, -200]);
});

test("without the replay there is no gold yet, and a broken answer is nothing", () => {
  assert.equal(toDetails({ ...raw(true), radiant_gold_adv: null }, match.games[0], match).gold, null);
  assert.equal(toDetails({}, match.games[0], match), null);
  assert.equal(toDetails(raw(true), { ...match.games[0], winner: { id: 99 } }, match), null);
});

const playing = { ...match, status: "running", games: [match.games[0], { position: 2, status: "running", begin_at: "2026-12-12T12:32:53Z" }] };
const live = (extra) => ({
  match_id: "201", deactivate_time: 0, last_update_time: at("2026-12-12T12:58:00Z"), game_time: 1200, radiant_lead: 3000, radiant_score: 9, dire_score: 4,
  team_name_radiant: "Team Spirit", team_name_dire: "1win", players: [{ name: "a", hero_id: 5, team: 0 }, { name: "b", hero_id: 0, team: 1 }], ...extra,
});

test("the live game is found by one name, and the lead follows the match's order", () => {
  const game = findLiveGame(playing, [live({ team_name_radiant: "X", team_name_dire: "Y" }), live()]);
  assert.deepEqual([game.position, game.sourceId, game.seconds, game.lead], [2, 201, 1200, -3000]); // Spirit, the second team, is ahead
  assert.deepEqual(game.sides.map((s) => [s.teamId, s.radiant, s.kills, s.players]), [[10, false, 4, [{ name: "b", hero: null }]], [20, true, 9, [{ name: "a", hero: 5 }]]]);
});

test("a live game that ended, or the one before, isn't it", () => {
  assert.equal(findLiveGame(playing, [live({ deactivate_time: 5 })]), null);
  assert.equal(findLiveGame(playing, [live({ last_update_time: at("2026-12-12T11:40:00Z") })]), null);
  assert.equal(findLiveGame({ ...playing, games: [match.games[0]] }, [live()]), null);
});

test("a team and its academy in the same match don't get swapped", () => {
  const derby = { ...playing, opponents: [{ opponent: { id: 1, name: "Spirit Academy" } }, { opponent: { id: 2, name: "Team Spirit" } }] };
  assert.deepEqual(findLiveGame(derby, [live({ team_name_dire: "Team Spirit Academy" })]).sides.map((s) => s.radiant), [false, true]);
});

// Valve's live league game (GetLiveLeagueGames), trimmed to what we read.
const valvePlayer = (account_id, hero_id, kills, net_worth) => ({ account_id, hero_id, kills, death: 2, assists: 7, last_hits: 150, level: 14, gold_per_min: 480, net_worth });
const valveGame = {
  match_id: 202,
  league_id: 777,
  stream_delay_s: 120,
  radiant_team: { team_name: "1win" },
  dire_team: { team_name: "Team Spirit" },
  players: [{ account_id: 1, name: "Rad" }, { account_id: 2, name: "Dire" }, { account_id: 3, name: "caster" }],
  scoreboard: {
    duration: 1199.6,
    radiant: { score: 5, bans: [{ hero_id: 7 }], players: [valvePlayer(1, 5, 4, 9000)] },
    dire: { score: 11, bans: [{ hero_id: 8 }], players: [valvePlayer(2, 0, 9, 14000)] },
  },
};

test("Valve's live game gives each player's numbers, and wins over OpenDota's", () => {
  const now = Date.parse("2026-12-12T12:58:00Z") + 120_000; // Valve's numbers are the broadcast's, two minutes behind; "at" is when it answered
  const [converted] = fromLeagueGames([valveGame, { match_id: 9 }], now); // one without a scoreboard is left out
  const game = findLiveGame(playing, [converted, live()]);
  assert.deepEqual([game.sourceId, game.valve, game.seconds, game.at, game.lead], [202, true, 1199, now, -5000]);
  assert.equal(game.leagueId, 777);
  assert.deepEqual(game.sides.map((s) => [s.teamId, s.radiant, s.kills, s.bans]), [[10, true, 5, [7]], [20, false, 11, [8]]]);
  assert.deepEqual(game.sides[1].players, [{ name: "Dire", hero: null, level: 14, kills: 9, deaths: 2, assists: 7, netWorth: 14000, goldPerMin: 480, lastHits: 150 }]);
  // Without Valve, OpenDota's still does.
  assert.equal(findLiveGame(playing, [live()]).valve, false);
});

test("a smaller league's games: those that started near PandaScore's start, closest first, not taken", () => {
  const start = at("2026-12-15T13:09:15Z");
  const history = [
    { match_id: 1, start_time: start + 1800 },
    { match_id: 2, start_time: start + 300 },
    { match_id: 3, start_time: start - 7200 }, // the series before
    { match_id: 4, start_time: start + 600 },
  ];
  assert.deepEqual(leagueCandidates(history, start), [2, 4, 1]);
  assert.deepEqual(leagueCandidates(history, start, new Set([2]), 1), [4]);
  assert.deepEqual(leagueCandidates(undefined, start), []);
});

test("the live gold has one value a minute, whatever the readings", () => {
  let gold = addReading(null, 605, 100);
  gold = addReading(gold, 640, 200);
  assert.deepEqual(gold, { start: 10, values: [200] });
  gold = addReading(gold, 13 * 60, 500);
  assert.deepEqual(gold, { start: 10, values: [200, 300, 400, 500] });
  assert.equal(addReading(gold, 660, 9), gold);
});
