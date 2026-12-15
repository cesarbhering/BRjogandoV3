// League of Legends, the game being played, from LoL Esports (server/live/lolLiveMatch.js). Run with npm test.
// The answers are trimmed from the 2026 Worlds final, game 1 (Gen.G vs Bilibili Gaming), as the feed gave them.
import test from "node:test";
import assert from "node:assert/strict";
import { feedTime, findLiveEvent, toLolLiveGame } from "../server/live/lolLiveMatch.js";

const GEN = "100205573495116443";
const BLG = "99566404853854212";
// PandaScore has them the other way round, to check the sides follow the match, not the feed.
const match = { opponents: [{ opponent: { id: 20, name: "Bilibili Gaming", acronym: "BLG" } }, { opponent: { id: 10, name: "Gen.G", acronym: "GEN" } }] };
const event = (teams, state = "inProgress") => ({ id: "e1", type: "match", state, match: { teams } });
const details = {
  match: {
    teams: [{ id: GEN, name: "Gen.G Esports", code: "GEN" }, { id: BLG, name: "BILIBILI GAMING", code: "BLG" }],
    games: [{ number: 1, id: "g1", state: "inProgress" }, { number: 2, id: "g2", state: "unstarted" }],
  },
};
const player = (participantId, summonerName, championId) => ({ participantId, summonerName, championId });
const numbers = (participantId, kills, totalGold, creepScore) => ({ participantId, level: 13, kills, deaths: 1, assists: 2, totalGold, creepScore });
const window = (gameState = "in_game") => ({
  esportsGameId: "g1",
  gameMetadata: {
    blueTeamMetadata: { esportsTeamId: GEN, participantMetadata: [player(2, "GEN Canyon", "LeeSin"), player(1, "GEN Kiin", "Olaf")] },
    redTeamMetadata: { esportsTeamId: BLG, participantMetadata: [player(6, "BLG Bin", "KSante")] },
  },
  frames: [
    { rfc460Timestamp: "2026-11-14T20:12:59.000Z", gameState },
    {
      rfc460Timestamp: "2026-11-14T20:13:09.992Z",
      gameState,
      blueTeam: { totalGold: 33985, towers: 1, barons: 0, totalKills: 3, dragons: [], participants: [numbers(1, 0, 6159, 162), numbers(2, 2, 6400, 152)] },
      redTeam: { totalGold: 36368, towers: 2, barons: 0, totalKills: 3, dragons: ["ocean", "chemtech", "hextech"], participants: [numbers(6, 0, 7239, 204)] },
    },
  ],
});
const start = Date.parse("2026-11-14T19:53:15.072Z");

test("the live event is the one where both teams fit, by name or code, in either order", () => {
  const ours = event([{ name: "BILIBILI GAMING", code: "BLG" }, { name: "Gen.G Esports", code: "GEN" }]);
  assert.equal(findLiveEvent(match, [event([{ name: "T1", code: "T1" }, { name: "Gen.G Academy", code: "GENA" }]), ours]), ours);
  assert.equal(findLiveEvent(match, [event([{ name: "BILIBILI GAMING", code: "BLG" }, { name: "T1", code: "T1" }])]), null); // one side only
  assert.equal(findLiveEvent(match, [{ ...ours, state: "completed" }]), null);
});

test("a frame becomes the live game: sides in the match's order, numbers per player, the clock from the first frame", () => {
  const game = toLolLiveGame(match, details, window(), start, 1234);
  assert.deepEqual([game.position, game.sourceId, game.seconds, game.at, game.lead], [1, "g1", 1195, 1234, 2383]);
  assert.deepEqual(game.sides.map((s) => [s.teamId, s.blue, s.kills, s.gold, s.towers, s.dragons, s.barons]), [[20, false, 3, 36368, 2, 3, 0], [10, true, 3, 33985, 1, 0, 0]]);
  // In the game's order (top first), the team's code off each name.
  assert.deepEqual(game.sides[1].players.map((p) => [p.name, p.hero, p.kills, p.netWorth, p.lastHits]), [["Kiin", "Olaf", 0, 6159, 162], ["Canyon", "LeeSin", 2, 6400, 152]]);
});

test("a game that's over, or a side nobody can tell, gives nothing", () => {
  assert.equal(toLolLiveGame(match, details, window("finished"), start), null);
  const strangers = { opponents: [{ opponent: { id: 1, name: "T1" } }, { opponent: { id: 2, name: "HLE" } }] };
  assert.equal(toLolLiveGame(strangers, details, window(), start), null);
  assert.equal(toLolLiveGame(match, details, null, start), null);
  assert.equal(toLolLiveGame(match, details, window(), null).seconds, 0); // the clock unknown, the rest still shows
});

test("the feed is asked a minute back, on ten seconds", () => {
  assert.equal(feedTime(Date.parse("2026-11-14T20:14:07.500Z")), "2026-11-14T20:13:00Z");
});
