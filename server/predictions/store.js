// Predictions: who each visitor thinks will win a match. No account, name or IP: a random key made by the
// browser on the first pick (app/composables/usePredictions.js), kept here only as a one-way hash, like the chat's.
// Table predictions (server/chat/db.js). Functions take the database, so the tests run them on one in memory.
import { createHash } from "node:crypto";
import { PUBLIC_OVER } from "../../shared/utils/predictions.js";

export const PREDICTION_MONTHS = 12; // also in the privacy policy

const KEY = /^[\w-]{32,64}$/;

/** The visitor a key stands for (its hash), or null when it isn't a key. */
export const voterOf = (key) => (KEY.test(String(key || "")) ? createHash("sha256").update(String(key)).digest("hex") : null);

export function savePick(db, { matchId, voter, side }, now = Date.now()) {
  db.prepare(
    `INSERT INTO predictions (match_id, voter, side, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (match_id, voter) DO UPDATE SET side = excluded.side`
  ).run(matchId, voter, side, now);
}

export const getPick = (db, matchId, voter) =>
  (voter && db.prepare("SELECT side FROM predictions WHERE match_id = ? AND voter = ?").get(matchId, voter)?.side) || null;

/** How many picks each side has: { <side>: n }. */
export const countPicks = (db, matchId) =>
  Object.fromEntries(db.prepare("SELECT side, COUNT(*) AS n FROM predictions WHERE match_id = ? GROUP BY side").all(matchId).map((r) => [r.side, r.n]));

/** A visitor's picks, the latest made first: [{ matchId, side }]. */
export const listPicks = (db, voter, limit) =>
  db.prepare("SELECT match_id AS matchId, side FROM predictions WHERE voter = ? ORDER BY created_at DESC LIMIT ?").all(voter, limit).map((r) => ({ ...r }));

export const deletePicks = (db, voter) => db.prepare("DELETE FROM predictions WHERE voter = ?").run(voter).changes;

/** The splits anyone may see, of the matches with more than PUBLIC_OVER picks: { <match id>: { <side>: n } }. */
export function publicSplits(db, matchIds) {
  if (!matchIds.length) return {};
  const rows = db
    .prepare(`SELECT match_id, side, COUNT(*) AS n FROM predictions WHERE match_id IN (${matchIds.map(() => "?").join()}) GROUP BY match_id, side`)
    .all(...matchIds);
  const splits = {};
  for (const { match_id: id, side, n } of rows) (splits[id] ||= {})[side] = n;
  return Object.fromEntries(Object.entries(splits).filter(([, counts]) => Object.values(counts).reduce((sum, n) => sum + n, 0) > PUBLIC_OVER));
}

/** Removes the picks shown beside a chat user's messages (messages.pick, see server/plugins/socket.io.js). */
export const deletePickMarks = (db, userId) => db.prepare("UPDATE messages SET pick = NULL WHERE user_id = ? AND pick IS NOT NULL").run(userId).changes;

/** Forgets picks older than PREDICTION_MONTHS, also beside chat messages. Returns how many picks. */
export function forgetOldPicks(db, now = Date.now()) {
  const before = new Date(now);
  before.setMonth(before.getMonth() - PREDICTION_MONTHS);
  db.prepare("UPDATE messages SET pick = NULL WHERE created_at < ? AND pick IS NOT NULL").run(before.getTime());
  return db.prepare("DELETE FROM predictions WHERE created_at < ?").run(before.getTime()).changes;
}

/**
 * What a visitor may see of a match's picks: { open, total, counts, mine }. counts is null while the match is
 * open, has few picks (PUBLIC_OVER) and they haven't picked.
 */
export function viewPicks(db, matchId, voter, open) {
  const counts = countPicks(db, matchId);
  const mine = getPick(db, matchId, voter);
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  return {
    open,
    total,
    counts: mine || !open || total > PUBLIC_OVER ? counts : null,
    mine,
  };
}
