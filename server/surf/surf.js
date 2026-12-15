// Surf: the WSL Championship Tour, for the home page (a card per upcoming event, a strip while one is on) and each
// event's page (/surfe/<key>). Read from worldsurfleague.com through server/utils/wsl.js and kept in memory and in
// .data/live/surf.json (safe to delete: rebuilt from WSL).
//
//   - the season's schedule (this year's and next): twice a day, two requests;
//   - an event, from the day before its window opens to the day after it closes: its results page (the day's call and
//     its divisions, men's and women's), each division's rounds still in play, and once every FULL_MS all of them.
//     Every LIVE_MS while a heat is on, every QUIET_MS otherwise. About 5 requests a read.
//   - an event that's over and was never read whole (the season before we started, say): once, one per tick, so its
//     results are there too (about 13 requests each).
// The Championship Tour always has Brazilians; an event whose draw is known and has none isn't listed, and one that's
// over is listed only once read (its page would otherwise say the draw isn't out).
import { wsl, wslUrl } from "../utils/wsl";
import { parseDivisionPage, parseEventPage, parseSchedule } from "./parse";
import { readJson, writeJson } from "../live/store";
import { brazilianHeats, isBrazilian, surfEventKey, surfEventState, today } from "#shared/utils/surf";

const FILE = "surf.json";
const DAY = 24 * 60 * 60 * 1000;
const TICK_MS = 60 * 1000;
const SCHEDULE_MS = 12 * 60 * 60 * 1000;
const LIVE_MS = 2 * 60 * 1000;
const QUIET_MS = 15 * 60 * 1000;
const FULL_MS = 3 * 60 * 60 * 1000;
const KEEP_MS = 400 * DAY; // events this long over are forgotten
const UPCOMING_MAX = 12;

let state = null; // { scheduleAt, events: { <key>: event }, names: { <athlete id>: full name } }
const load = () => {
  if (state) return state;
  state = readJson(FILE) || { scheduleAt: 0, events: {} };
  // Names already in the file count too (it may predate the list).
  state.names ||= {};
  for (const surfer of Object.values(state.events).flatMap((e) => (e.divisions || []).flatMap((d) => d.heats.flatMap((h) => h.surfers))))
    if (surfer.id && surfer.name && !SHORT.test(surfer.name)) state.names[surfer.id] = surfer.name;
  return state;
};

// Heats not surfed yet show only "L. Silva": full names are remembered by WSL athlete id from every page read, and
// complete the short ones.
const SHORT = /^[A-Z]\.\s/;
function withFullNames(heats) {
  for (const surfer of heats.flatMap((h) => h.surfers)) {
    if (!surfer.id || !surfer.name) continue;
    if (!SHORT.test(surfer.name)) state.names[surfer.id] = surfer.name;
    else if (state.names[surfer.id]) surfer.name = state.names[surfer.id];
  }
  return heats;
}
const save = () => writeJson(FILE, state);

// ---- Reading WSL ------------------------------------------------------------------------------------

async function readSchedule() {
  load();
  const year = new Date().getUTCFullYear();
  for (const y of [year, year + 1]) {
    for (const found of parseSchedule(await wsl(`/events?all=1&year=${y}`), y)) {
      const key = surfEventKey(found.slug, found.year);
      state.events[key] = { ...state.events[key], ...found, key, path: found.path || state.events[key]?.path || null };
    }
  }
  const oldest = today(Date.now() - KEEP_MS);
  for (const [key, event] of Object.entries(state.events)) if (event.end < oldest) delete state.events[key];
  state.scheduleAt = Date.now();
  save();
}

const isOpen = (event, now = Date.now()) => !!event.path && today(now - DAY) <= event.end && today(now + DAY) >= event.start;
const isLive = (event) => (event.divisions || []).some((d) => d.heats.some((h) => h.state === "live"));
const done = (round) => /^completed/i.test(round.status || "");

async function readEvent(event) {
  const full = !event.fullAt || Date.now() - event.fullAt >= FULL_MS;
  const page = parseEventPage(await wsl(`${event.path}/results`), event.year);
  const divisions = [];
  for (const division of page.divisions) {
    const base = `${event.path}/results?statEventId=${division.id}`;
    const first = parseDivisionPage(await wsl(base));
    const heats = new Map((event.divisions?.find((d) => d.id === division.id)?.heats || []).map((h) => [h.id, h]));
    for (const heat of first.heats) heats.set(heat.id, heat);
    const shown = new Set(first.heats.map((h) => h.round));
    for (const round of first.rounds.filter((r) => !shown.has(r.name) && (full || !done(r)))) {
      for (const heat of parseDivisionPage(await wsl(`${event.path}/results?roundId=${round.id}&statEventId=${division.id}`)).heats) heats.set(heat.id, heat);
    }
    divisions.push({ ...division, rounds: first.rounds, heats: withFullNames([...heats.values()]) });
  }
  // A redesign of WSL's pages shows up here first.
  if (!divisions.some((d) => d.heats.length) && event.start <= today()) console.warn(`[surf] ${event.key}: no heats read; has WSL's page changed?`);
  const { divisions: _, ...facts } = page;
  Object.assign(event, { ...facts, name: facts.name || event.name, start: facts.start || event.start, end: facts.end || event.end, divisions, readAt: Date.now(), ...(full ? { fullAt: Date.now() } : {}) });
  save();
}

async function tick() {
  load();
  try {
    if (Date.now() - state.scheduleAt >= SCHEDULE_MS) await readSchedule();
    for (const event of Object.values(state.events).filter((e) => isOpen(e))) {
      const every = isLive(event) ? LIVE_MS : QUIET_MS;
      if (event.readAt && Date.now() - event.readAt < every) continue;
      await readEvent(event).catch((error) => console.warn(`[surf] ${event.key}: ${error.message}`));
    }
    const missed = Object.values(state.events).find((e) => e.path && !e.fullAt && surfEventState(e) === "over" && !e.failedAt);
    if (missed) await readEvent(missed).catch((error) => {
      missed.failedAt = Date.now(); // not tried again until the next start
      console.warn(`[surf] ${missed.key}: ${error.message}`);
    });
  } catch (error) {
    console.warn(`[surf] ${error.message}`); // tried again at the next tick
  }
}

let timer = null;

export function startSurfJob() {
  stopSurfJob();
  const loop = async () => {
    await tick();
    timer = setTimeout(loop, TICK_MS);
    timer.unref?.();
  };
  timer = setTimeout(loop, 30_000); // the match lists first
  timer.unref?.();
}

export function stopSurfJob() {
  clearTimeout(timer);
}

// ---- What the pages get -------------------------------------------------------------------------------

const slimSurfer = ({ name, country, score, result, placeholder }) => ({ name, country, score, result, placeholder });
const brazilianNames = (event) => [...new Set((event.divisions || []).flatMap((d) => d.heats.flatMap((h) => h.surfers.filter(isBrazilian).map((s) => s.name))))];
// Known draw without a Brazilian: not ours to list. Over and never read: nothing to show yet.
const hasHeats = (event) => (event.divisions || []).some((d) => d.heats.length);
const listed = (event) => (hasHeats(event) ? brazilianNames(event).length > 0 : surfEventState(event) !== "over");

/** An event for the home page: what the card or the strip shows. */
function summary(event) {
  return {
    key: event.key,
    name: event.name,
    start: event.start,
    end: event.end,
    location: event.location,
    stop: event.stop,
    state: surfEventState(event),
    call: event.call || null,
    brazilians: brazilianNames(event),
    heats: brazilianHeats(event)
      .slice(0, 3)
      .map((h) => ({ id: h.id, division: h.division, round: h.round, number: h.number, state: h.state, surfers: h.surfers.map(slimSurfer) })),
    source: event.path ? wslUrl(`${event.path}/main`) : null,
  };
}

/** { live, upcoming }: the events on now, and the next ones by date. From memory, never a request to WSL. */
export function surfOverview() {
  const events = Object.values(load().events).filter(listed).sort((a, b) => a.start.localeCompare(b.start));
  const withState = events.map((e) => [e, surfEventState(e)]);
  return {
    live: withState.filter(([, s]) => s === "live").map(([e]) => summary(e)),
    upcoming: withState.filter(([, s]) => s === "upcoming").slice(0, UPCOMING_MAX).map(([e]) => summary(e)),
  };
}

/** One event, whole (every heat read), or null. */
export function surfEvent(key) {
  const event = load().events[key];
  if (!event || !listed(event)) return null;
  return { ...summary(event), divisions: event.divisions || [], readAt: event.readAt || null };
}

/** Every listed event, for the sitemap. */
export const surfEvents = () => Object.values(load().events).filter(listed);
