// Team addresses, /times/<game>/<team> (shared/utils/teams.js). Run with npm test.
import test from "node:test";
import assert from "node:assert/strict";
import { findGameBySegment, teamGameSegment, teamNameSlug, teamPath } from "../shared/utils/teams.js";

test("a team's address is its game and its name, without the words that say nothing", () => {
  assert.equal(teamPath({ name: "FURIA", slug: "furia" }, "cs-go"), "/times/cs2/furia");
  assert.equal(teamPath({ name: "FURIA Esports", slug: "furia-esports-valorant" }, "valorant"), "/times/valorant/furia");
  assert.equal(teamPath({ name: "paiN Gaming", slug: "pain-gaming" }, "league-of-legends"), "/times/lol/pain");
  assert.equal(teamPath({ name: "Team Liquid", slug: "liquid" }, "r6-siege"), "/times/r6/liquid");
  assert.equal(teamNameSlug("Sécrêt  Team!"), "secret");
  assert.equal(teamNameSlug("Gaming"), "gaming"); // never all of it
  assert.equal(teamNameSlug("Team"), "team");
});

test("a name without Latin letters uses PandaScore's slug; without either there is no page", () => {
  assert.equal(teamPath({ name: "疯狂水世界", slug: "crazy-water" }, "dota-2"), "/times/dota-2/crazy-water");
  assert.equal(teamPath({ name: "疯狂水世界", slug: null }, "dota-2"), null);
});

test("games without a page keep their own slug, and only featured games are lists", () => {
  assert.equal(teamGameSegment("kog"), "kog");
  assert.equal(findGameBySegment("cs2")?.slug, "cs-go");
  assert.equal(findGameBySegment("kog"), null);
});
