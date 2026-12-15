// Who gets notifications (the phone app): each device's address at Firebase, its three switches and what it
// saved. No account, name or IP. The app sends its whole state every time something changes
// (PUT /api/push/device), so there is nothing to merge.
//
// Tables push_devices, push_targets and push_events (server/chat/db.js). Functions take the database, so the
// tests run them on one in memory.

/** Creates or replaces a device. previousAddress: its address before Firebase changed it. */
export function saveDevice(db, device, now = Date.now()) {
  const { address, previousAddress, platform, locale, soon, live, result, follows, matches, exceptions } = device;
  db.exec("BEGIN");
  try {
    if (previousAddress && previousAddress !== address) deleteDevice(db, previousAddress);
    const { id } = db
      .prepare(
        `INSERT INTO push_devices (address, platform, locale, soon, live, result, created_at, seen_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (address) DO UPDATE SET platform = excluded.platform, locale = excluded.locale,
           soon = excluded.soon, live = excluded.live, result = excluded.result, seen_at = excluded.seen_at
         RETURNING id`
      )
      .get(address, platform, locale, +soon, +live, +result, now, now);
    db.prepare("DELETE FROM push_targets WHERE device_id = ?").run(id);
    const add = db.prepare("INSERT OR IGNORE INTO push_targets (device_id, kind, target_id) VALUES (?, ?, ?)");
    for (const follow of follows) add.run(id, follow.type, follow.id);
    for (const match of matches) add.run(id, "match", match);
    for (const match of exceptions) add.run(id, "except", match);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/**
 * The registered devices, last heard from first, for the admin's test (/admin): what each wants and saved, never its
 * whole address (only its start, to tell them apart). seenAt: its last check-in; the app checks in when something
 * changes, or once a week, not every time it opens.
 */
export function listDevices(db, limit = 50) {
  return db
    .prepare(
      `SELECT d.id, d.platform, d.locale, d.soon, d.live, d.result, d.created_at AS createdAt, d.seen_at AS seenAt, substr(d.address, 1, 8) AS start,
         (SELECT COUNT(*) FROM push_targets t WHERE t.device_id = d.id AND t.kind = 'match') AS matches,
         (SELECT COUNT(*) FROM push_targets t WHERE t.device_id = d.id AND t.kind IN ('team', 'player')) AS follows
       FROM push_devices d ORDER BY d.seen_at DESC LIMIT ?`
    )
    .all(limit)
    .map((d) => ({ ...d, soon: !!d.soon, live: !!d.live, result: !!d.result }));
}

export const countDevices = (db) => db.prepare("SELECT COUNT(*) AS n FROM push_devices").get().n;

/** One device's address and language, by its id (listDevices), or null. */
export const deviceById = (db, id) => db.prepare("SELECT address, locale FROM push_devices WHERE id = ?").get(id) || null;

export function deleteDevice(db, address) {
  return db.prepare("DELETE FROM push_devices WHERE address = ?").run(address).changes > 0;
}

const EVENTS = new Set(["soon", "live", "result"]);

/**
 * Devices to tell about a match's event: with that switch on, and the match saved by hand, or one of its
 * sides followed and the match not left out (the same rule as useBookmarks in the app).
 */
export function recipients(db, match, event) {
  if (!EVENTS.has(event)) throw new Error(`Unknown event ${event}`);
  const sides = (match.opponents || [])
    .filter((entry) => entry?.opponent?.id)
    .map((entry) => [entry.type === "Player" ? "player" : "team", entry.opponent.id]);
  const followed = sides.map(() => "(t.kind = ? AND t.target_id = ?)").join(" OR ") || "0";
  return db
    .prepare(
      `SELECT d.address, d.platform, d.locale FROM push_devices d WHERE d.${event} = 1 AND (
         EXISTS (SELECT 1 FROM push_targets t WHERE t.device_id = d.id AND t.kind = 'match' AND t.target_id = ?)
         OR (EXISTS (SELECT 1 FROM push_targets t WHERE t.device_id = d.id AND (${followed}))
             AND NOT EXISTS (SELECT 1 FROM push_targets t WHERE t.device_id = d.id AND t.kind = 'except' AND t.target_id = ?)))`
    )
    .all(match.id, ...sides.flat(), match.id);
}

// A "starts soon" is sent again only when the match moved at least this much later.
const MOVED_MS = 30 * 60 * 1000;

/**
 * Takes an event of a match for sending. False when it was already taken: each one goes out once, also after a
 * restart. Taken before sending, so a crash in the middle loses some notifications instead of repeating them.
 */
export function claimEvent(db, matchId, event, beginAt, now = Date.now()) {
  return (
    db
      .prepare(
        `INSERT INTO push_events (match_id, event, begin_at, sent_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (match_id, event) DO UPDATE SET begin_at = excluded.begin_at, sent_at = excluded.sent_at
         WHERE push_events.event = 'soon' AND excluded.begin_at >= push_events.begin_at + ${MOVED_MS}`
      )
      .run(matchId, event, beginAt, now).changes > 0
  );
}

export const DEVICE_MONTHS = 6; // also in the privacy policy
const EVENT_KEEP_MS = 7 * 24 * 60 * 60 * 1000;

/** Forgets devices whose app wasn't opened for DEVICE_MONTHS, and old events. Returns how many devices. */
export function cleanUp(db, now = Date.now()) {
  db.prepare("DELETE FROM push_events WHERE sent_at < ?").run(now - EVENT_KEEP_MS);
  const before = new Date(now);
  before.setMonth(before.getMonth() - DEVICE_MONTHS);
  return db.prepare("DELETE FROM push_devices WHERE seen_at < ?").run(before.getTime()).changes;
}
