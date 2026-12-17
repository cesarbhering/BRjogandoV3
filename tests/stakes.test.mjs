// What a playoff match is worth. Run with npm test.
import test from "node:test";
import assert from "node:assert/strict";
import { stakeOf } from "../shared/utils/stakes.js";

const stake = (name, tournament = "Playoffs") => stakeOf({ name, tournament: { name: tournament } });

test("each round says what it's worth", () => {
  const rounds = {
    "Grand Final: A vs B": "title", "Final: A vs B": "title", "Lower bracket final: A vs B": "out", "Lower Bracket Round 1 match 2: A vs B": "out",
    "Upper bracket final: A vs B": "lower", "Upper Bracket Semifinal 1: A vs B": "lower", "Semifinal 2: A vs B": "final", "Quarterfinal 4: A vs B": "semifinal",
    "Round of 16 Match 5: A vs B": "quarterfinal", "3rd place decider: A vs B": "third", "Round 1: A vs B": "playoffs", "A vs B": "playoffs",
  };
  for (const [name, expected] of Object.entries(rounds)) assert.equal(stake(name), expected, name);
});

test("nothing outside playoffs", () => {
  assert.equal(stake("Decider match: A vs B", "Group B"), null);
  assert.equal(stake("Grand Final: A vs B", "Group Stage"), null);
  assert.equal(stakeOf(null), null);
});
