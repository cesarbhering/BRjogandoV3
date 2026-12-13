// Predictions: the rules and what is stored. Run with npm test.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { isOpenForPicks, outcomeOf, recordOf, splitOf } from "../shared/utils/predictions.js";
import { deletePickMarks, deletePicks, forgetOldPicks, getPick, listPicks, publicSplits, savePick, viewPicks, voterOf } from "../server/predictions/store.js";

const NOW = Date.parse("2026-12-13T12:00:00Z");
const opponents = [{ type: "Team", opponent: { id: 1 } }, { type: "Team", opponent: { id: 2 } }];
const match = (extra) => ({ id: 10, status: "not_started", begin_at: "2026-12-13T15:00:00Z", opponents, ...extra });

function database() {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE predictions (match_id INTEGER, voter TEXT, side INTEGER, created_at INTEGER, PRIMARY KEY (match_id, voter)) WITHOUT ROWID; CREATE TABLE messages (id INTEGER PRIMARY KEY, user_id TEXT, pick INTEGER, created_at INTEGER)");
  return db;
}

test("picks are taken until the scheduled start", () => {
  assert.equal(isOpenForPicks(match(), NOW), true);
  assert.equal(isOpenForPicks(match({ begin_at: "2026-12-13T12:00:00Z" }), NOW), false);
  assert.equal(isOpenForPicks(match({ status: "running" }), NOW), false);
  assert.equal(isOpenForPicks(match({ opponents: opponents.slice(1) }), NOW), false);
  assert.equal(isOpenForPicks(match({ begin_at: null }), NOW), false);
  assert.equal(isOpenForPicks(null, NOW), false);
});

test("how a pick went", () => {
  assert.equal(outcomeOf(match({ status: "running" }), 1), "pending");
  assert.equal(outcomeOf(match({ status: "finished", winner_id: 1 }), 1), "hit");
  assert.equal(outcomeOf(match({ status: "finished", winner_id: 2 }), 1), "miss");
  assert.equal(outcomeOf(match({ status: "finished", winner_id: null }), 1), "void");
  assert.equal(outcomeOf(match({ status: "finished", winner_id: 2 }), 3), "void");
  assert.equal(outcomeOf(match({ status: "canceled" }), 1), "void");
});

test("the record ignores what doesn't count", () => {
  assert.deepEqual(recordOf(["pending", "hit", "void", "hit", "miss", "hit"]), { settled: 4, hits: 3, streak: 2 });
  assert.deepEqual(recordOf([]), { settled: 0, hits: 0, streak: 0 });
});

test("only a real key is a visitor, and the key itself isn't stored", () => {
  const key = "a".repeat(64);
  assert.match(voterOf(key), /^[0-9a-f]{64}$/);
  assert.notEqual(voterOf(key), key);
  for (const bad of [null, "", "short", "x".repeat(65), "a b".repeat(15)]) assert.equal(voterOf(bad), null);
});

test("one pick per visitor, which can change; the split is hidden until you pick", () => {
  const db = database();
  savePick(db, { matchId: 10, voter: "a", side: 1 }, NOW);
  savePick(db, { matchId: 10, voter: "a", side: 2 }, NOW);
  savePick(db, { matchId: 10, voter: "b", side: 2 }, NOW);
  assert.equal(getPick(db, 10, "a"), 2);
  assert.deepEqual(viewPicks(db, 10, "a", true), { open: true, total: 2, counts: { 2: 2 }, mine: 2 });
  assert.deepEqual(viewPicks(db, 10, "c", true), { open: true, total: 2, counts: null, mine: null });
  assert.deepEqual(viewPicks(db, 10, null, false), { open: false, total: 2, counts: { 2: 2 }, mine: null });
});

test("picks can be deleted, and old ones are forgotten", () => {
  const db = database();
  savePick(db, { matchId: 10, voter: "a", side: 1 }, NOW);
  savePick(db, { matchId: 11, voter: "a", side: 1 }, Date.parse("2025-12-01T00:00:00Z"));
  savePick(db, { matchId: 10, voter: "b", side: 1 }, NOW);
  assert.equal(forgetOldPicks(db, NOW), 1);
  assert.deepEqual(listPicks(db, "a", 10), [{ matchId: 10, side: 1 }]);
  assert.equal(deletePicks(db, "a"), 1);
  assert.equal(getPick(db, 10, "b"), 1);
});

test("over 10 picks, the split is public", () => {
  const db = database();
  for (let i = 0; i < 10; i++) savePick(db, { matchId: 10, voter: `v${i}`, side: i < 7 ? 1 : 2 }, NOW);
  assert.deepEqual(publicSplits(db, [10, 11]), {});
  assert.equal(viewPicks(db, 10, null, true).counts, null);
  savePick(db, { matchId: 10, voter: "v10", side: 2 }, NOW);
  assert.deepEqual(publicSplits(db, [10, 11]), { 10: { 1: 7, 2: 4 } });
  assert.deepEqual(viewPicks(db, 10, null, true).counts, { 1: 7, 2: 4 });
  assert.deepEqual(publicSplits(db, []), {});
});

test("percentages follow the order of the teams and add up to 100", () => {
  assert.deepEqual(splitOf({ 1: 1, 2: 2 }, match()), { total: 3, percents: [33, 67] });
  assert.deepEqual(splitOf({ 2: 5 }, match()), { total: 5, percents: [0, 100] });
  assert.equal(splitOf({}, match()), null);
  assert.equal(splitOf(null, match()), null);
});

test("deleting or forgetting picks also clears them beside chat messages", () => {
  const db = database();
  const add = db.prepare("INSERT INTO messages (user_id, pick, created_at) VALUES (?, ?, ?)");
  add.run("ana", 1, NOW);
  add.run("bia", 2, NOW);
  add.run("bia", 2, Date.parse("2025-12-01T00:00:00Z"));
  assert.equal(deletePickMarks(db, "ana"), 1);
  forgetOldPicks(db, NOW);
  assert.deepEqual(db.prepare("SELECT pick FROM messages ORDER BY id").all().map((m) => m.pick), [null, 2, null]);
});
