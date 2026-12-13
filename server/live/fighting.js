// Fighting games, from start.gg: Street Fighter 6 and Tekken 8 (owner, 2026-12-13: "there are good Brazilians fighting for
// titles"). PandaScore has none. The matches join its lists (server/live/matches.js) in the same shape, so cards, the
// modal, chat, predictions and the archive treat them like any other; what is followed is decided in fightingMatch.js.
//
// Two jobs: every 15 minutes the tournaments of the last days and the next months (about 8 requests); every minute, of each
// followed event being played, the matches that changed (1 request each). A match seldom has a set time: players are
// called when a station is free, so most go from unknown to live, and whether they show as live depends on the organisers.
import { archiveMatch } from "./archive";
import { FIGHTING_GAMES, isFollowed, isWanted, placeOf, tierOf, toMatch } from "./fightingMatch";
import { readJson, writeJson } from "./store";
import { FIGHTING_ID_START } from "#shared/utils/fighting";

const DISCOVER_MS = 15 * 60 * 1000;
const POLL_MS = 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const PAST_DAYS = 3;
const AHEAD_DAYS = 150;
const TOURNAMENTS_PER_PAGE = 60; // at first: see smaller
const DISCOVER_PAGES = 14;
const SETS_PER_PAGE = 24; // about 20 objects each, of the 1,000 a request may have; 40 was too many
const SET_PAGES = 5;
const EVENTS_AT_ONCE = 12; // followed at the same time, biggest first
const LIVE_MAX_MS = 2 * 60 * 60 * 1000; // a set left "in progress" this long was forgotten by the organisers
const PAST_FEATURED = 3; // in the home page's recent results
const FILE = "fighting.json";
const SEED_FILE = "fighting-seeded.json";
const SEED_DAYS = 300;

let events = new Map(); // id -> event (see toMatch), with state and polledAt
let sets = new Map(); // our match id -> { match, place, eventId, country }
let version = 0;

// ---- Requests ---------------------------------------------------------------------------------------

// A request may have 1,000 objects, and how many a tournament brings (its events) isn't known before asking. Too many: the
// same thing again from the first page, with half as many at a time.
async function smaller(perPage, read) {
  for (let size = perPage; ; size = Math.floor(size / 2))
    try {
      return await read(size);
    } catch (error) {
      if (size < 6 || !/complexity/i.test(error.message)) throw error;
    }
}

const TOURNAMENTS = `query ($games: [ID], $from: Timestamp, $to: Timestamp, $page: Int, $perPage: Int) {
  tournaments(query: { page: $page, perPage: $perPage, sortBy: "startAt asc", filter: { videogameIds: $games, afterDate: $from, beforeDate: $to, published: true } }) {
    pageInfo { totalPages }
    nodes { id name countryCode city addrState timezone isOnline startAt endAt images(type: "profile") { url }
      events(filter: { videogameId: $games }) { id name slug state type numEntrants startAt videogame { id } } }
  }
}`;
const SET = `id state fullRoundText lPlacement startAt startedAt completedAt updatedAt totalGames winnerId
  stream { streamName streamSource streamId }
  slots { entrant { id participants { gamerTag player { id gamerTag user { location { country } } } } } standing { stats { score { value } } } }`;
const SETS = `query ($id: ID!, $since: Timestamp, $page: Int, $perPage: Int) {
  event(id: $id) { state sets(page: $page, perPage: $perPage, sortType: RECENT, filters: { updatedAfter: $since, state: [1, 2, 3, 6], hideEmpty: true }) { pageInfo { totalPages } nodes { ${SET} } } }
}`;

function toEvent(event, tournament) {
  const of = { entrants: event.numEntrants || 0, online: !!tournament.isOnline, country: tournament.countryCode || (/\bbra[sz]il\b/i.test(tournament.name) ? "BR" : null), tournament: { id: tournament.id, name: tournament.name, image: tournament.images?.[0]?.url?.split("?")[0] || null } };
  return {
    ...of,
    tier: tierOf(of),
    id: event.id,
    name: event.name,
    slug: event.slug,
    state: event.state, // CREATED | ACTIVE | COMPLETED
    singles: event.type === 1,
    gameId: event.videogame.id,
    city: [tournament.city, tournament.countryCode === "BR" ? tournament.addrState : null].filter(Boolean).join(", ") || null,
    timeZone: tournament.timezone || null,
    start: (event.startAt || tournament.startAt) * 1000,
    end: (tournament.endAt || event.startAt || tournament.startAt) * 1000,
  };
}

/** The followed events between two moments (ms): of each tournament, the biggest one-against-one event of each game. */
const findEvents = (from, to, maxPages) => smaller(TOURNAMENTS_PER_PAGE, (perPage) => readEvents(from, to, Math.ceil((maxPages * TOURNAMENTS_PER_PAGE) / perPage), perPage));

async function readEvents(from, to, maxPages, perPage) {
  const found = [];
  for (let page = 1; page <= maxPages; page++) {
    const { tournaments } = await startgg(TOURNAMENTS, { games: [...FIGHTING_GAMES.keys()], page, perPage, from: Math.floor(from / 1000), to: Math.floor(to / 1000) });
    for (const tournament of tournaments.nodes) {
      const main = new Map();
      for (const raw of tournament.events || []) {
        if (!FIGHTING_GAMES.has(raw.videogame?.id)) continue;
        const event = toEvent(raw, tournament);
        if (isFollowed(event) && event.entrants >= (main.get(event.gameId)?.entrants ?? 0)) main.set(event.gameId, event);
      }
      found.push(...main.values());
    }
    if (page >= tournaments.pageInfo.totalPages) break;
  }
  return found;
}

async function discover() {
  const now = Date.now();
  const next = new Map();
  for (const event of await findEvents(now - PAST_DAYS * DAY, now + AHEAD_DAYS * DAY, DISCOVER_PAGES)) {
    const before = events.get(event.id);
    const ended = before?.state === "ACTIVE" && event.state === "COMPLETED";
    next.set(event.id, { ...event, polledAt: before?.polledAt || 0, completedSeen: ended ? now : before?.completedSeen || 0 });
  }
  // One still being played that left the window (a long league) stays until its matches are old.
  for (const [id, event] of events) if (!next.has(id) && event.state === "ACTIVE" && now - event.start < 10 * DAY) next.set(id, event);
  events = next;
  save();
}

async function pollEvent(event) {
  const now = Date.now();
  // The first time, the latest matches only; then what changed, with a minute to spare.
  const since = event.polledAt ? Math.floor(event.polledAt / 1000) - 60 : Math.floor(event.start / 1000) - 86_400;
  let changed = false;
  for (let page = 1; page <= SET_PAGES; page++) {
    const data = await startgg(SETS, { id: event.id, since, page, perPage: SETS_PER_PAGE });
    if (!data.event) return;
    event.state = data.event.state || event.state;
    for (const set of data.event.sets.nodes) if (isWanted(set, event) && place(set, event)) changed = true;
    if (page >= data.event.sets.pageInfo.totalPages) break;
  }
  event.polledAt = now;
  if (changed) version++;
}

/** Puts a set in the list. True when it changed something. */
function place(set, event) {
  const match = toMatch(set, event);
  const before = sets.get(match.id);
  if (before && JSON.stringify(before.match) === JSON.stringify(match)) return false;
  sets.set(match.id, { match, place: placeOf(set), eventId: event.id, country: event.country });
  if (match.status === "finished") archiveMatch(match);
  return true;
}

function prune() {
  const now = Date.now();
  for (const [id, { match }] of sets) {
    const at = Date.parse(match.end_at || match.modified_at || match.begin_at || 0) || 0;
    const old = match.status === "finished" ? now - at > PAST_DAYS * DAY : match.status === "running" ? now - at > LIVE_MAX_MS && now - Date.parse(match.begin_at || 0) > LIVE_MAX_MS : now - at > 2 * DAY;
    if (!old) continue;
    sets.delete(id);
    version++;
  }
}

async function poll() {
  const now = Date.now();
  const due = [...events.values()]
    .filter((e) => isFollowed(e) && e.start <= now && (e.state === "ACTIVE" || (e.state === "COMPLETED" ? !e.polledAt || e.polledAt < e.completedSeen : now - e.start < 3 * DAY)))
    .sort((a, b) => b.entrants - a.entrants)
    .slice(0, EVENTS_AT_ONCE);
  for (const event of due) {
    const was = event.state;
    await pollEvent(event);
    // Once more after it ends, for the last results.
    if (was !== "COMPLETED" && event.state === "COMPLETED") event.completedSeen = Date.now() + 1;
  }
  prune();
  if (due.length) save();
}

/** Once per installation: the top 8 of the last months' events go to the archive, so the game pages have results from the first day. */
async function seed() {
  if (readJson(SEED_FILE)) return;
  const now = Date.now();
  let archived = 0;
  // A window at a time: a search reaches 10,000 results at most.
  for (let days = SEED_DAYS; days > 0; days -= 25)
    for (const event of await findEvents(now - days * DAY, now - (days - 25) * DAY, 30)) {
      if (event.state !== "COMPLETED") continue;
      const data = await startgg(SETS, { id: event.id, since: Math.floor(event.start / 1000) - 86_400, page: 1, perPage: SETS_PER_PAGE });
      for (const set of data.event?.sets?.nodes || [])
        if (set.state === 3 && isWanted(set, event)) {
          archiveMatch(toMatch(set, event));
          archived++;
        }
      await new Promise((resolve) => setTimeout(resolve, 1200)); // leaves room for the other jobs
    }
  writeJson(SEED_FILE, { at: now });
  console.info(`[fighting] ${archived} matches of the last months archived`);
}

// ---- Reading: what server/live/matches.js and the pages ask -------------------------------------------

const timeOf = (match) => Date.parse(match.begin_at || match.scheduled_at || 0) || 0;

/** Grows whenever a match changes; added to the lists' versions. */
export const fightingVersion = () => version;
export const getFightingMatch = (id) => sets.get(id)?.match || null;
export const getFightingEnded = () => [...sets.values()].map((s) => s.match).filter((m) => m.status === "finished");

/** The fighting matches of a list ("running", "upcoming", "past"), to be mixed with PandaScore's. */
export function getFighting(occurrence) {
  const all = [...sets.values()];
  const now = Date.now();
  if (occurrence === "running") return all.filter((s) => s.match.status === "running").map((s) => s.match);
  // Only with a time of its own: most are called when a station is free.
  if (occurrence === "upcoming") return all.filter((s) => s.match.status === "not_started" && timeOf(s.match) > now).map((s) => s.match);
  // The home page has room for a few results: finals, and how Brazilians did abroad.
  const isBr = (m) => m.opponents.some((o) => o.opponent.nationality === "BR");
  return all
    .filter((s) => s.match.status === "finished" && isBr(s.match) && (s.place <= 2 || (s.country !== "BR" && s.place <= 16)))
    .map((s) => s.match)
    .sort((a, b) => Date.parse(b.end_at || 0) - Date.parse(a.end_at || 0))
    .slice(0, PAST_FEATURED);
}

/** The coming (and current) tournaments of a game, soonest first, for its page. */
export function listTournaments(slug, limit = 15) {
  const now = Date.now();
  return [...events.values()]
    .filter((e) => FIGHTING_GAMES.get(e.gameId)?.slug === slug && isFollowed(e) && e.state !== "COMPLETED" && e.end + DAY > now)
    .sort((a, b) => a.start - b.start || b.entrants - a.entrants)
    .filter((e, i, list) => list.findIndex((other) => other.tournament.id === e.tournament.id) === i)
    .slice(0, limit)
    .map((e) => ({ id: e.id, name: e.tournament.name, start: new Date(e.start).toISOString(), timeZone: e.timeZone, tier: e.tier, live: e.state === "ACTIVE", entrants: e.entrants, country: e.online ? null : e.country, city: e.online ? null : e.city, online: e.online, url: `https://www.start.gg/${e.slug}` }));
}

// ---- Two players' last matches ---------------------------------------------------------------------------

// start.gg can't filter by two players (its playerIds filter gives the other one's matches against anybody): the last ones of
// the first are read with only who played, and then the ones between the two in full.
const THEIR_SETS = `query ($id: ID!, $page: Int) {
  player(id: $id) { sets(page: $page, perPage: 90, filters: { state: [3], hideEmpty: true }) { pageInfo { totalPages } nodes { id slots { entrant { participants { player { id } } } } } } }
}`;
const THEIR_PAGES = 2;
const EVENT = `event { id name slug type state numEntrants startAt videogame { id } tournament { id name countryCode city addrState timezone isOnline startAt images(type: "profile") { url } } }`;

const met = new Map(); // matches of events we don't follow, shown only in a head-to-head: our id -> match
const MET_MAX = 500;
/** A match of a head-to-head, for its result (api/matches/<id>/summary). */
export const getMetMatch = (id) => met.get(id) || null;

/** The last finished matches between two players (our ids) of these games. */
export async function fightingHeadToHead(a, b, limit) {
  const [first, second] = [a - FIGHTING_ID_START, b - FIGHTING_ID_START];
  const ids = [];
  for (let page = 1; page <= THEIR_PAGES; page++) {
    const { player } = await startgg(THEIR_SETS, { id: first, page });
    for (const set of player?.sets?.nodes || []) {
      const sides = (set.slots || []).map((slot) => slot?.entrant?.participants);
      if (/^\d+$/.test(String(set.id)) && sides.length === 2 && sides.every((p) => p?.length === 1) && sides.some((p) => Number(p[0].player?.id) === second)) ids.push(set.id);
    }
    if (!player?.sets || page >= player.sets.pageInfo.totalPages) break;
  }
  if (!ids.length) return [];
  const data = await startgg(`query { ${ids.slice(0, 15).map((id, i) => `s${i}: set(id: ${Number(id)}) { ${SET} ${EVENT} }`).join(" ")} }`);
  const matches = [];
  for (const set of Object.values(data)) {
    if (!set || !FIGHTING_GAMES.has(set.event?.videogame?.id) || set.event.type !== 1) continue;
    const { tournament, ...event } = set.event;
    const of = toEvent(event, tournament);
    const match = toMatch(set, of);
    // Only followed events go to the archive, or small ones would show among the game's results.
    if (isFollowed(of)) archiveMatch(match);
    else {
      met.set(match.id, match);
      if (met.size > MET_MAX) met.delete(met.keys().next().value);
    }
    matches.push(match);
  }
  return matches.sort((x, y) => Date.parse(y.end_at || 0) - Date.parse(x.end_at || 0)).slice(0, limit);
}

// ---- Jobs ---------------------------------------------------------------------------------------------------

const save = () => writeJson(FILE, { events: [...events], sets: [...sets] });

let timers = [];

export function startFightingJobs() {
  stopFightingJobs();
  if (!hasStartggToken()) return console.info("[fighting] no STARTGG_TOKEN: no fighting games");
  const saved = readJson(FILE);
  if (saved) {
    events = new Map(saved.events);
    sets = new Map(saved.sets);
  }
  version = 1;
  const every = (ms, first, work) => {
    const loop = async () => {
      try {
        await work();
      } catch (error) {
        console.warn(`[fighting] ${error.message}`);
      }
      const timer = setTimeout(loop, ms);
      timer.unref?.();
      timers.push(timer);
      timers = timers.slice(-9); // the three loops' last ones, with room
    };
    const timer = setTimeout(loop, first);
    timer.unref?.();
    timers.push(timer);
  };
  every(DISCOVER_MS, 5_000, discover);
  every(POLL_MS, 25_000, poll);
  every(60 * 60 * 1000, 90_000, seed); // does nothing once it's done
}

export function stopFightingJobs() {
  timers.forEach(clearTimeout);
  timers = [];
}
