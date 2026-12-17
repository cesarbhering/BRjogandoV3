import { test } from "node:test";
import assert from "node:assert/strict";
import { surfEventState } from "../shared/utils/surf.js";

const pipe = { start: "2026-12-08", end: "2026-12-20", status: "standby" };
const state = (at, more = {}) => surfEventState({ ...pipe, ...more }, Date.parse(at));

test("the last day lasts until midnight in Hawaii", () => {
  assert.equal(state("2026-12-21T00:30:00Z"), "live"); // 14:30 of the 20th there
  assert.equal(state("2026-12-21T09:59:00Z"), "live");
  assert.equal(state("2026-12-21T10:00:00Z"), "over");
});

test("WSL's word that it's over still ends it at once", () => {
  assert.equal(state("2026-12-20T22:00:00Z", { status: "completed" }), "over");
});
