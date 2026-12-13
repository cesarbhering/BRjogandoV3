// Fighting games: which start.gg matches we show, and how they become matches. Run with npm test.
import test from "node:test";
import assert from "node:assert/strict";
import { countryCode, isFollowed, isWanted, roundName, tierOf, toMatch } from "../server/live/fightingMatch.js";
import { isFightingId } from "../shared/utils/fighting.js";
import { stakeOf } from "../shared/utils/stakes.js";

const side = (entrant, name, country, score) => ({ entrant: { id: entrant, participants: [{ gamerTag: name, player: { id: entrant + 1000, user: country === undefined ? null : { location: { country } } } }] }, standing: { stats: { score: { value: score } } } });
const set = (extra = {}) => ({
  id: 110493392, state: 3, fullRoundText: "Losers Semi-Final", lPlacement: 4, startAt: 1795377600, startedAt: 1795386375, completedAt: 1795386898, updatedAt: 1795386898, totalGames: 5, winnerId: 2,
  stream: { streamName: "BC", streamSource: "YOUTUBE", streamId: "UCJ71wjjhrjRQs2xQGxEudnw" }, slots: [side(1, "Zangief_bolado", "Brazil", 1), side(2, "NotPedro", "Brazil", 3)], ...extra,
});
const event = (extra = {}) => ({ id: 7, name: "SF6", slug: "tournament/bc/event/sf6", singles: true, tier: "a", entrants: 134, country: "BR", online: false, gameId: 43868, tournament: { id: 9, name: "Battle Coliseum 2026", image: null }, ...extra });

test("only S and A tier events, by name and size", () => {
  const tier = (name, entrants = 0, extra = {}) => tierOf({ entrants, online: false, country: null, tournament: { name }, ...extra });
  const online = { online: true };
  for (const name of ["Evo 2026", "EVO Japan 2027", "Evo Brazil 2027", "Capcom Cup 12", "TEKKEN World Tour 2025 Global Finals", "Esports World Cup 2026: Street Fighter 6", "COMBO BREAKER 2026"]) assert.equal(tier(name), "s", name);
  for (const name of ["Frosty Faustings XIX 2027", "Battle Coliseum 2026", "Treta Championship 2026", "Ultimate Fighting Arena 2026", "CEO 2026"]) assert.equal(tier(name), "a", name);
  assert.equal(tier("MOOR1NG 2026", 297), "a");
  assert.equal(tier("BR Kumite - World Warrior 2026 - Brazil Final", 8, online), "a");
  assert.equal(tier("World Warrior 2026 - Japan 5", 1355, online), "a");
  assert.equal(tier("Esports World Cup 2026: Street Fighter 6 - LCQ", 269), "a");
  // Weeklies, qualifiers with a big name in theirs, small regions.
  assert.equal(tier("TNS Tekken 8 #99", 322, online), null);
  assert.equal(tier("#76 BR Kumite - Street Fighter 6", 119, { ...online, country: "BR" }), null);
  assert.equal(tier("Road to EVO Brasil 2026 by Jc_mrs - Etapa 02/08", 127, { ...online, country: "BR" }), null);
  assert.equal(tier("World Warrior 2026 - Central America East", 70, online), null);
  assert.equal(tier("Fightchê #12", 12, { country: "BR" }), null);
  assert.equal(isFollowed(event()), true);
  assert.equal(isFollowed(event({ singles: false })), false);
  assert.equal(isFollowed(event({ tier: null })), false);
});

test("the top 8 everywhere; before it, only Brazilians abroad", () => {
  const pools = { lPlacement: 65 };
  assert.equal(isWanted(set(), event()), true);
  assert.equal(isWanted(set(pools), event()), false);
  assert.equal(isWanted(set(pools), event({ country: "US" })), true);
  assert.equal(isWanted(set({ ...pools, slots: [side(1, "a", "Japan", 0), side(2, "b", undefined, 2)] }), event({ country: "US" })), false);
  assert.equal(isWanted(set({ id: "preview_1" }), event()), false);
  assert.equal(isWanted(set({ slots: [side(1, "a", "Brazil"), { entrant: null }] }), event()), false);
});

test("a set becomes a match like the others", () => {
  const match = toMatch(set(), event());
  assert.ok(isFightingId(match.id));
  assert.equal(match.name, "Losers bracket semifinal: Zangief_bolado vs NotPedro");
  assert.deepEqual([match.status, match.begin_at, match.end_at, match.number_of_games], ["finished", "2026-11-22T22:26:15Z", "2026-11-22T22:34:58Z", 5]);
  assert.equal(match.winner_id, match.opponents[1].opponent.id);
  assert.deepEqual(match.results.map((r) => r.score), [1, 3]);
  assert.deepEqual(match.opponents.map((o) => [o.type, o.opponent.nationality]), [["Player", "BR"], ["Player", "BR"]]);
  assert.equal(match.streams_list[0].raw_url, "https://www.youtube.com/channel/UCJ71wjjhrjRQs2xQGxEudnw");
  assert.equal(match.source.url, "https://www.start.gg/tournament/bc/event/sf6");
  assert.equal(stakeOf(match), "out");
});

test("a disqualification is a walkover, and a stream we can't name isn't a link", () => {
  const match = toMatch(set({ slots: [side(1, "a", "Brazil", -1), side(2, "b", "Chile", 0)], stream: { streamName: "x y/z", streamSource: "TWITCH" } }), event());
  assert.equal(match.forfeit, true);
  assert.deepEqual(match.results.map((r) => r.score), [0, 0]);
  assert.deepEqual(match.streams_list, []);
});

test("rounds and countries are read", () => {
  assert.deepEqual(["Grand Final", "Winners Final", "Losers Quarter-Final", "Losers Round 3"].map(roundName), ["Grand Final", "Winners bracket final", "Losers bracket quarterfinal", "Losers bracket round 3"]);
  assert.deepEqual(["Brazil", "United States", "Japan", "South Korea", "Germany", "United Kingdom", "Turkey", "Dominican Republic", "Nowhere", null].map(countryCode), ["BR", "US", "JP", "KR", "DE", "GB", "TR", "DO", null, null]);
});
