// UFCalendar's events and Wikipedia's are the same nights under different names and dates (Sydney's Sunday morning
// is Saturday in UTC). Plain functions, no requests (tests/ufc.test.mjs).
import { nameKey } from "./parse.js";

const DAY = 24 * 60 * 60 * 1000;
const numberOf = (title) => /^UFC (\d{2,4})\b/i.exec(String(title || ""))?.[1] || null;

/** The calendar's event for one of ours, or null. */
export function matchCalendar(event, calendar) {
  const number = numberOf(event.title) || numberOf(event.page);
  const noon = Date.parse(`${event.date}T12:00:00Z`);
  if (number) {
    const same = calendar.find((c) => numberOf(c.title) === number);
    // The same number far off: one of them has an old date, so no time rather than a wrong one.
    if (same) return Math.abs(Date.parse(same.starts_at) - noon) < 4 * DAY ? same : null;
  }
  const names = new Set(nameKey(event.title).split(" "));
  const shared = (c) => nameKey(c.title).split(" ").filter((word) => names.has(word)).length;
  return (
    calendar
      // Less than two days from noon of the venue's date: every time zone, and never the week before or after.
      .filter((c) => Math.abs(Date.parse(c.starts_at) - noon) < 1.75 * DAY && !(numberOf(c.title) && numberOf(c.title) !== number))
      .sort((a, b) => shared(b) - shared(a) || Math.abs(Date.parse(a.starts_at) - noon) - Math.abs(Date.parse(b.starts_at) - noon))[0] || null
  );
}

/** The main event's result as the calendar has it: { winner, loser, method, round, time }, or null. */
export function headlineResult(row) {
  const h = row?.headline;
  if (!h?.winner_fighter_id || !h.fighter_a || !h.fighter_b) return null;
  const [winner, loser] = h.fighter_a.id === h.winner_fighter_id ? [h.fighter_a, h.fighter_b] : [h.fighter_b, h.fighter_a];
  if (winner.id !== h.winner_fighter_id) return null;
  return { winner: winner.name, loser: loser.name, method: h.method || null, round: h.round || null, time: h.time || null };
}

/** The card with the main event's result filled in, while Wikipedia doesn't have it yet. */
export function withHeadline(bouts, result) {
  const main = bouts[0];
  if (!main || main.winner != null || !result) return bouts;
  const last = (name) => nameKey(name).split(" ").at(-1);
  const names = main.sides.map((side) => nameKey(side.name));
  let index = names.indexOf(nameKey(result.winner));
  // Spelled differently: both surnames must be there, or it's another fight.
  if (index === -1) {
    const lasts = main.sides.map((side) => last(side.name));
    if (lasts[0] === lasts[1] || !lasts.includes(last(result.loser))) return bouts;
    index = lasts.indexOf(last(result.winner));
  }
  if (index === -1) return bouts;
  return [{ ...main, winner: index, method: result.method, round: result.round, time: result.time }, ...bouts.slice(1)];
}
