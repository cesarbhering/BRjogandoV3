// The live match highlighted on the home page. Run with npm test.
import test from "node:test";
import assert from "node:assert/strict";
import { pickHighlight } from "../shared/utils/highlight.js";

const pick = (matches) => pickHighlight(matches, { isBrazilian: (m) => !!m.br, viewers: (m) => m.v ?? null })?.id ?? null;

test("a Brazilian match comes before any audience", () => {
  assert.equal(pick([{ id: 1, v: 100_000 }, { id: 2, v: 50, br: true }]), 2);
  assert.equal(pick([{ id: 1, v: 100_000 }, { id: 2, br: true }]), 2);
});

test("of several Brazilian matches, the most watched; the first while nobody is counted", () => {
  assert.equal(pick([{ id: 1, br: true, v: 10 }, { id: 2, br: true, v: 900 }, { id: 3, br: true }]), 2);
  assert.equal(pick([{ id: 1, br: true }, { id: 2, br: true }]), 1);
});

test("without Brazilians, only over 20,000 viewers", () => {
  assert.equal(pick([{ id: 1, v: 20_000 }, { id: 2 }]), null);
  assert.equal(pick([{ id: 1, v: 20_001 }, { id: 2, v: 45_000 }]), 2);
  assert.equal(pick([]), null);
});
