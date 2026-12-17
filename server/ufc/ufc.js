// UFC, shown only where a Brazilian fights (owner, 2026-12-16): the home page's strip, /ufc and /ufc/<key>.
// Kept in memory and .data/live/ufc.json (safe to delete, except that it has the month's UFCalendar count).
//
//   - Wikipedia (server/utils/wikipedia.js): the scheduled events and the roster's countries every SCHEDULE_MS, in one
//     request; the cards every CARDS_MS, in one; every NIGHT_MS while an event is on, for the results.
//   - UFCalendar (server/utils/ufcalendar.js): start times once a day and, on a night with Brazilians, the main
//     event's winner a few times (server/ufc/budget.js). Without a key or requests left, events have a date and no time.
//
// Visitors never cause a request to either. An event is known by Wikipedia's page id, which survives its renames
// ("UFC Fight Night 300" becomes "UFC Fight Night: A vs. B"); its key, the address, never changes once given.
import { wikipediaPages } from "../utils/wikipedia";
import { hasUfcalendar, ufcalendarEvents } from "../utils/ufcalendar";
import { readJson, writeJson } from "../live/store";
import { countryOf, parseCard, parseRoster, parseSchedule } from "./parse";
import { headlineResult, matchCalendar, withHeadline } from "./calendar";
import { canSpend, listingDue, monthOf, nightDue } from "./budget";
import { demoEvent } from "./demo";
import { hasBrazilian, orient, pickStrip, resultsAllowed, ufcEventAt, ufcState } from "#shared/utils/ufc";

const FILE = "ufc.json";
const LIST_PAGE = "List of UFC events";
const ROSTER_PAGE = "List of current UFC fighters";
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const TICK_MS = 60 * 1000;
const SCHEDULE_MS = 6 * HOUR;
const CARDS_MS = HOUR;
const NIGHT_MS = 3 * 60 * 1000;
const RETRY_MS = 15 * 60 * 1000;
const SETTLE_MS = 4 * DAY; // a card is read again this long after its night: results and fixes
const KEEP_MS = 400 * DAY;
const RECENT_MAX = 6;

let state = null;
const load = () => {
  state ||= readJson(FILE) || {};
  state.events ||= {}; // <page id>: event
  state.flags ||= {}; // only ever added to: a fighter who left the roster keeps their country
  state.wiki ||= {};
  state.calendar ||= {};
  state.usage ||= {};
  return state;
};
const save = () => writeJson(FILE, state);
const all = () => Object.values(load().events);
const dayMs = (event) => Date.parse(`${event.date}T12:00:00Z`);

function newKey(event) {
  const number = /^UFC (\d{2,4})\b/i.exec(event.title)?.[1] || /^UFC (\d{2,4})\b/i.exec(event.page)?.[1];
  const base = number ? `ufc-${number}` : `ufc-fight-night-${event.date}`;
  return all().some((other) => other.key === base) ? `${base}-${event.id}` : base;
}

// A card, with the last one kept when the page suddenly has none (an edit gone wrong).
function putCard(event, text) {
  const card = parseCard(text);
  if (card.title && /^UFC\b/.test(card.title)) event.title = card.title;
  if (card.bouts.length || !event.bouts?.length) event.bouts = card.bouts;
  else console.warn(`[ufc] ${event.key}: nothing read from its card; keeping the last one`);
}

// ---- Wikipedia ---------------------------------------------------------------------------------

async function readSchedule(now) {
  state.wiki.scheduleTriedAt = now;
  const lists = await wikipediaPages({ titles: [LIST_PAGE, ROSTER_PAGE] });
  const textOf = (title) => lists.pages.find((page) => page.title === lists.resolve(title))?.text;

  const flags = parseRoster(textOf(ROSTER_PAGE));
  if (Object.keys(flags).length) Object.assign(state.flags, flags);
  else console.warn("[ufc] the roster: nothing read; has Wikipedia's page changed?");

  const schedule = parseSchedule(textOf(LIST_PAGE));
  if (!schedule.length) {
    console.warn("[ufc] the schedule: nothing read; has Wikipedia's page changed?");
    return save();
  }
  const { pages, resolve } = await wikipediaPages({ titles: schedule.map((event) => event.page) });
  const seen = new Set();
  for (const found of schedule) {
    const page = pages.find((p) => p.title === resolve(found.page));
    if (!page || !/^UFC\b/.test(page.title) || seen.has(page.id)) continue;
    seen.add(page.id);
    const event = state.events[page.id] || { id: page.id };
    if (event.date && event.date !== found.date) Object.assign(event, { startsAt: null, mainAt: null, prelimsAt: null });
    Object.assign(event, found, { page: page.title, scheduled: true });
    putCard(event, page.text);
    event.key ||= newKey(event);
    state.events[page.id] = event;
  }
  for (const [id, event] of Object.entries(state.events)) {
    if (seen.has(Number(id))) continue;
    event.scheduled = false;
    // Off the list before its night: canceled or postponed. After it, it just moved to the past events.
    if (dayMs(event) > now + 2 * DAY) event.dropped = true;
    if (dayMs(event) < now - KEEP_MS) delete state.events[id];
  }
  for (const id of seen) delete state.events[id].dropped;
  state.wiki.scheduleAt = state.wiki.cardsAt = now;
  applyTimes();
  save();
}

async function readCards(now, events) {
  state.wiki.cardsTriedAt = now;
  const { pages } = await wikipediaPages({ ids: events.map((event) => event.id) });
  for (const page of pages) if (state.events[page.id]) putCard(state.events[page.id], page.text);
  state.wiki.cardsAt = now;
  save();
}

// ---- UFCalendar --------------------------------------------------------------------------------

/** One request, counted before it leaves: a failed one is spent too. null when there's none to spend. */
async function askCalendar(query, now) {
  if (!hasUfcalendar() || !canSpend(state.usage, now)) return null;
  if (state.usage.month !== monthOf(now)) state.usage = { month: monthOf(now), count: 0, left: null };
  state.usage.count++;
  save();
  try {
    const { events, left } = await ufcalendarEvents(query);
    state.usage.left = left;
    save();
    return events;
  } catch (error) {
    if (error.left != null) state.usage.left = error.left;
    save();
    throw error;
  }
}

function applyTimes() {
  const rows = (state.calendar.rows || []).filter((row) => !["cancelled", "postponed"].includes(row.status));
  for (const event of Object.values(state.events)) {
    if (event.completed) continue;
    const row = matchCalendar(event, rows);
    if (!row) continue;
    Object.assign(event, { startsAt: row.starts_at, mainAt: row.main_card_at || null, prelimsAt: row.prelims_at || null });
  }
}

async function readTimes(now) {
  state.calendar.triedAt = now;
  const rows = await askCalendar({ status: "upcoming" }, now);
  if (!rows) return;
  state.calendar.okAt = now;
  state.calendar.rows = rows.map(({ title, starts_at, main_card_at, prelims_at, status }) => ({ title, starts_at, main_card_at, prelims_at, status }));
  applyTimes();
  save();
}

async function readWinner(event, now) {
  event.checks = (event.checks || 0) + 1;
  event.checkedAt = now;
  const day = (ms) => new Date(ms).toISOString().slice(0, 10);
  const start = Date.parse(event.startsAt);
  const row = matchCalendar(event, (await askCalendar({ from: day(start), to: day(start + DAY) }, now)) || []);
  if (!row) return;
  const result = headlineResult(row);
  if (result) event.headline = result;
  if (row.status === "completed") event.completed = true;
  save();
}

// ---- The job -------------------------------------------------------------------------------------

async function attempt(what, run) {
  try {
    await run();
  } catch (error) {
    console.warn(`[ufc] ${what}: ${error.message}`);
  }
}

async function tick() {
  load();
  const now = Date.now();
  const { wiki } = state;
  if (now - (wiki.scheduleAt || 0) >= SCHEDULE_MS && now - (wiki.scheduleTriedAt || 0) >= RETRY_MS) await attempt("schedule", () => readSchedule(now));

  const open = all().filter((event) => !event.dropped && dayMs(event) > now - SETTLE_MS);
  // From the first fight to ten hours after the main card: results come in edit by edit.
  const onNow = open.filter((event) => event.startsAt && now >= Date.parse(event.startsAt) && now <= ufcEventAt(event) + 10 * HOUR);
  const every = onNow.length ? NIGHT_MS : CARDS_MS;
  if (open.length && now - (wiki.cardsAt || 0) >= every && now - (wiki.cardsTriedAt || 0) >= Math.min(every, RETRY_MS))
    await attempt("cards", () => readCards(now, onNow.length ? onNow : open));

  if (hasUfcalendar() && all().length && listingDue(state.calendar, now, import.meta.dev) && canSpend(state.usage, now)) await attempt("times", () => readTimes(now));
  for (const event of onNow) {
    if (!brazilianBouts(event, now).length) continue;
    const settled = event.completed || !!event.headline || event.bouts?.[0]?.winner != null;
    if (nightDue({ ...event, settled }, now, import.meta.dev) && canSpend(state.usage, now)) await attempt(`winner of ${event.key}`, () => readWinner(event, now));
  }
}

let timer = null;

export function startUfcJob() {
  stopUfcJob();
  if (!hasUfcalendar()) console.warn("[ufc] no UFCALENDAR_API_KEY: events will have dates, without times");
  const loop = async () => {
    await tick().catch((error) => console.warn(`[ufc] ${error.message}`));
    timer = setTimeout(loop, TICK_MS);
    timer.unref?.();
  };
  timer = setTimeout(loop, 15_000); // the match lists first
  timer.unref?.();
}

export function stopUfcJob() {
  clearTimeout(timer);
}

// ---- What the pages get --------------------------------------------------------------------------

/** The card as it shows: countries from the roster, the Brazilian first, no result before the first fight. */
function cardOf(event, now) {
  const allowed = resultsAllowed(event, now);
  return withHeadline(event.bouts || [], allowed ? event.headline : null).map((bout) =>
    orient({
      id: bout.id,
      weight: bout.weight,
      title: bout.title,
      winner: allowed ? bout.winner : null,
      method: allowed ? bout.method : null,
      round: allowed ? bout.round : null,
      time: allowed ? bout.time : null,
      sides: bout.sides.map((side) => ({ name: side.name, champion: side.champion, country: countryOf(side, state.flags) })),
    })
  );
}
function brazilianBouts(event, now) {
  return cardOf(event, now).filter(hasBrazilian);
}

/** An event as pages get it, whole. */
function viewOf(event, now) {
  const bouts = cardOf(event, now);
  return {
    id: event.id,
    key: event.key,
    title: event.title,
    short: event.title.split(":")[0],
    date: event.date,
    startsAt: event.startsAt || null,
    prelimsAt: event.prelimsAt || null,
    mainAt: event.mainAt || null,
    venue: event.venue,
    city: event.city,
    country: event.country,
    state: ufcState({ ...event, bouts }, now),
    mainId: bouts[0]?.id || null,
    bouts,
    brazilian: bouts.filter(hasBrazilian),
    source: `https://en.wikipedia.org/wiki/${encodeURIComponent(event.page.replaceAll(" ", "_"))}`,
  };
}
const summary = ({ bouts, source, ...event }) => event;

/** Every event shown: with a Brazilian on the card, soonest first. From memory, never a request. */
function listed(now = Date.now()) {
  return all()
    .filter((event) => !event.dropped && event.key)
    .map((event) => viewOf(event, now))
    .filter((event) => event.brazilian.length)
    .sort((a, b) => ufcEventAt(a) - ufcEventAt(b));
}

/** { strip, upcoming, recent }. demo: development only (server/ufc/demo.js). */
export function ufcOverview({ demo } = {}) {
  const now = Date.now();
  const events = listed(now);
  let strip = pickStrip(events, now);
  if (import.meta.dev && demo) strip = demoEvent(events, demo) || strip;
  return {
    strip: strip ? summary(strip) : null,
    upcoming: events.filter((event) => event.state !== "over").map(summary),
    recent: events.filter((event) => event.state === "over").slice(-RECENT_MAX).reverse().map(summary),
  };
}

/** One event, by key or by id (the chat window knows the id), or null. */
export function ufcEvent(keyOrId, { demo } = {}) {
  const events = listed();
  const found = events.find((event) => event.key === keyOrId || String(event.id) === keyOrId) || null;
  if (import.meta.dev && demo && found) return demoEvent([found], demo);
  return found;
}

/** Every listed event, for the sitemap and llms.txt. */
export const ufcEvents = () => listed();
