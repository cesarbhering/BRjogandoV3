// The Counter-Strike ranking: reading Valve's file and finding our teams in it. Run with npm test.
import test from "node:test";
import assert from "node:assert/strict";
import { findInStandings, parseStandings } from "../server/live/csRanking.js";
import { mergeSquad } from "../server/live/csSquads.js";

const FILE = `### Standings as of 2026_12_07<br />

| Standing | Points | Team Name            | Roster                                     |          |
| :- | -: | :- | :- | :- |
| 2        |   1938 | FURIA                | FalleN, KSCERATO, molodoy, YEKINDAR, yuurih | [details](details/a.md) |
| 12       |   1626 | Nemiga               | KaiR0N-, khaN, robo, syph0, Xant3r         | [details](details/b.md) |
| 58       |   1212 | paiN                 | biguzera, Rkzinho, saffee, snow, Tatu      | [details](details/c.md) |
| 292      |    558 | paiN Academy         | Misfit, Rkzinho, shazn, Tatu, tsug         | [details](details/d.md) |
`;
const teams = parseStandings(FILE);

test("reads every row of the table, and only those", () => {
  assert.equal(teams.length, 4);
  assert.deepEqual(teams[0], { rank: 2, name: "FURIA", players: ["FalleN", "KSCERATO", "molodoy", "YEKINDAR", "yuurih"] });
});

test("finds a team by its squad, whatever its name", () => {
  assert.equal(findInStandings(teams, { name: "FURIA Esports", players: ["fallen", "Kscerato", "yuurih", "someone", "else"] }).rank, 2);
  assert.equal(findInStandings(teams, { name: "Nemiga Gaming", players: ["KaiR0N", "khaN", "robo"] }).rank, 12);
});

test("doesn't take an academy for the main team", () => {
  assert.equal(findInStandings(teams, { name: "paiN Academy", players: ["Misfit", "Rkzinho", "shazn", "Tatu", "tsug"] }).rank, 292);
  assert.equal(findInStandings(teams, { name: "paiN Gaming", players: ["biguzera", "saffee", "snow", "Rkzinho", "Tatu"] }).rank, 58);
});

test("trusts the exact name, even when our squad is unknown or out of date", () => {
  assert.equal(findInStandings(teams, { name: "furia" }).rank, 2);
  assert.equal(findInStandings(teams, { name: "FURIA", players: ["a", "b", "c", "d", "e"] }).rank, 2);
  assert.equal(findInStandings(teams, { name: "FURIA", players: ["biguzera", "saffee", "snow"] }).rank, 2);
  assert.equal(findInStandings(teams, { name: "Unknown" }), null);
  assert.equal(findInStandings(undefined, { name: "FURIA" }), null);
});

test("the squad is Valve's, with PandaScore's details where it has them", async () => {
  const known = [{ id: 1, name: "FalleN", image_url: "f.png" }, { id: 2, name: "guerri" }, { id: 3, name: "yuurih-", active: false }];
  let asked = null;
  const squad = await mergeSquad(["FalleN", "yuurih", "molodoy", "newcomer"], known, async (names) => {
    asked = names;
    return new Map([["molodoy", { id: 4, name: "molodoy", nationality: "KZ" }]]);
  });
  assert.deepEqual(asked, ["molodoy", "newcomer"]);
  assert.deepEqual(squad.map((p) => [p.id, p.name, p.active]), [[1, "FalleN", true], [3, "yuurih", true], [4, "molodoy", true], [null, "newcomer", true]]);
  assert.equal(squad[0].image_url, "f.png");
});
