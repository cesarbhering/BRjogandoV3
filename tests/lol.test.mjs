// League of Legends: reading Leaguepedia's rows. Run with npm test.
import test from "node:test";
import assert from "node:assert/strict";
import { findGames } from "../server/live/gameMatch.js";
import { lengthsToAsk, toCandidate, toLolDetails, toSeconds } from "../server/live/lolMatch.js";

const row = {
  id: "CBLOL_1", page: "CBLOL/2026 Season", team1: "LOUD", team2: "FURIA Esports", winner: "FURIA Esports", at: "2026-10-03 16:10:00", length: "26:45",
  kills1: "8", kills2: "21", gold1: "45000", gold2: "58000", towers1: "2", towers2: "9", dragons1: "1", dragons2: "3", barons1: "0", barons2: "", bans1: "Ahri,None,Vi", bans2: "Jinx",
};
const game = { position: 1, status: "finished", begin_at: "2026-10-03T16:04:38Z", length: 1605, winner: { id: 20 } };
const match = { opponents: [{ opponent: { id: 10, name: "LOUD" } }, { opponent: { id: 20, name: "FURIA Esports", acronym: "FUR" } }], games: [game] };
const players = Array.from({ length: 10 }, (_, i) => ({ id: "CBLOL_1", name: `p${i}`, champion: `C${i}`, kills: "1", deaths: "2", assists: "3", gold: "9000", cs: "200", role: String(5 - (i % 5)), side: i < 5 ? "1" : "2" }));

test("lengths and times are read as they come", () => {
  assert.equal(toSeconds("26:45"), 1605);
  assert.equal(toSeconds("61:02"), 3662);
  assert.equal(toSeconds(""), null);
  assert.deepEqual(lengthsToAsk([{ length: 1620 }]), ["26:59", "27:00", "27:01"]);
  assert.deepEqual(toCandidate(row), { id: "CBLOL_1", seconds: 1605, start: Date.parse("2026-10-03T16:10:00Z") / 1000, teams: ["LOUD", "FURIA Esports"] });
});

test("a game is found by its length, and one without a length never is", () => {
  assert.deepEqual([...findGames(match, [toCandidate(row)])], [[1, "CBLOL_1"]]);
  assert.equal(findGames(match, [toCandidate({ ...row, length: "" })]).size, 0);
});

test("sides follow the match's order, players their roles", () => {
  const details = toLolDetails(row, players, game, match);
  assert.deepEqual(details.sides.map((s) => [s.teamId, s.blue, s.kills, s.gold, s.towers, s.barons, s.bans]), [[10, true, 8, 45000, 2, 0, ["Ahri", "Vi"]], [20, false, 21, 58000, 9, null, ["Jinx"]]]);
  assert.deepEqual(details.sides[0].players.map((p) => p.name), ["p4", "p3", "p2", "p1", "p0"]);
  // The same teams the other way round in the match.
  assert.deepEqual(toLolDetails(row, players, game, { opponents: [...match.opponents].reverse() }).sides.map((s) => [s.teamId, s.blue]), [[20, false], [10, true]]);
});

test("a game still being filled in is left for later", () => {
  assert.equal(toLolDetails(row, players.slice(0, 7), game, match), null);
  assert.equal(toLolDetails({ ...row, winner: "" }, players, game, match), null);
});
