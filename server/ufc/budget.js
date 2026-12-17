// UFCalendar's free plan: 100 requests a month, for production and development together. When to spend one, as plain
// functions (tests/ufc.test.mjs). The count is kept in .data/live/ufc.json, so a deploy doesn't reset it.
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export const PER_MONTH = 90; // our own stop, under their 100
export const KEEP_LEFT = 10; // and when their own count (shared by every copy of the site) says this few are left
const LISTING_MS = DAY; // production: every event's times, once a day
const LISTING_DEV_MS = 7 * DAY; // a developer's copy spends from the same 100
const RETRY_MS = 6 * HOUR;
const NIGHT_FROM_MS = 2 * HOUR; // the main event ends two hours or more after the main card starts
const NIGHT_EVERY_MS = 20 * 60 * 1000;
const NIGHT_UNTIL_MS = 7 * HOUR;
export const NIGHT_CHECKS = 6;

export const monthOf = (now) => new Date(now).toISOString().slice(0, 7);

export function canSpend(usage, now) {
  if (usage?.month !== monthOf(now)) return true;
  return usage.count < PER_MONTH && !(usage.left != null && usage.left <= KEEP_LEFT);
}

export function listingDue({ okAt = 0, triedAt = 0 }, now, dev = false) {
  return now - okAt >= (dev ? LISTING_DEV_MS : LISTING_MS) && now - triedAt >= RETRY_MS;
}

/** On a night with Brazilians: the main event's winner, checked a few times until it's known. */
export function nightDue({ mainAt, checks = 0, checkedAt = 0, settled }, now, dev = false) {
  if (dev || settled || !mainAt || checks >= NIGHT_CHECKS) return false;
  const since = now - Date.parse(mainAt);
  return since >= NIGHT_FROM_MS && since <= NIGHT_UNTIL_MS && now - checkedAt >= NIGHT_EVERY_MS;
}
