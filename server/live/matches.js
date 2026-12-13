// The live, upcoming and recent match lists, kept in memory and served to every visitor from there.
// Visitors never cause a PandaScore request for the lists; only these two jobs do:
//
// - refresh (every 10 minutes): every running match (1 request), every upcoming match with both
//   opponents known (about 220, 3 pages) and the latest finished ones (1). Replaces the lists.
// - poll (every 30 s while something is live or about to start, 90 s otherwise): the matches PandaScore
//   changed most recently (/matches?sort=-modified_at), merged into the lists. A score, a match going
//   live or ending shows up here within one poll. We use this rather than /changes, which lags behind
//   and can only be filtered by type.
//
// Budget: polling ~120/h at most, refreshes ~30/h, Brazilian discovery ~35/day, lineups of matches
// worth archiving ~1 per such match. That leaves most of the free plan's 1,000/h for the match
// modal's routes (head-to-head, players, road to the title).
//
// Every match seen ending goes to the archive (server/live/archive.js), so its page outlives the lists.
import { ensureBrazilianIds, isBrazilianMatch } from "./brazil";
import { withGame } from "./game";
import { findTeamCountries, withCountries } from "./countries";
import { readJson, writeJson } from "./store";
import { archiveMatch } from "./archive";
import { getRosters, peekRosters, rosterKeyOf } from "./rosters";
import { rememberTeams } from "./teams";
import { streamsVersion, withStreams } from "./streams";
import { fightingVersion, getFighting, getFightingEnded, getFightingMatch } from "./fighting";

const REFRESH_MS = 10 * 60 * 1000;
const POLL_FAST_MS = 30 * 1000;
const POLL_SLOW_MS = 90 * 1000;
const SOON_MS = 15 * 60 * 1000; // an upcoming match starting this soon makes polling fast
const PAST_KEEP_MS = 3 * 24 * 60 * 60 * 1000; // Brazilian results kept this long
const PAST_GLOBAL = 5; // the newest results of any team, beside the Brazilian ones
const PAST_MAX = 12;
const STALE_MS = 12 * 60 * 60 * 1000; // an "upcoming" match this long past its start is hidden
const FILE = "matches.json";

const lists = { running: new Map(), upcoming: new Map(), past: new Map() };
// Start from the boot time, so a version a browser kept from before a restart never matches.
const boot = Date.now();
const versions = { running: boot, upcoming: boot, past: boot };
let lastModified = null; // newest modified_at merged so far (ISO strings compare in order)
let refreshedAt = 0;
let timers = [];
let pollTimer = null;

// ---- Reading ------------------------------------------------------------------------------

const timeOf = (match) => Date.parse(match.begin_at || match.scheduled_at || 0) || 0;
const endOf = (match) => Date.parse(match.end_at || match.begin_at || match.scheduled_at || 0) || 0;

// The flag is computed when served, so a rediscovery of Brazilian ids applies at once.
const withFlag = (match) => ({ ...withStreams(withCountries(withGame(match))), brazilian: isBrazilianMatch(match) });

export function getList(occurrence) {
  // Fighting games come from start.gg, in the same shape (server/live/fighting.js).
  const values = occurrence === "past" ? [...lists.past.values()] : [...lists[occurrence].values(), ...getFighting(occurrence)];
  if (occurrence === "upcoming") {
    // PandaScore sometimes never closes a match that didn't happen; one long past its start is dropped.
    const stale = Date.now() - STALE_MS;
    return values.filter((m) => timeOf(m) >= stale).sort((a, b) => timeOf(a) - timeOf(b)).map(withFlag);
  }
  if (occurrence === "running") return values.sort((a, b) => timeOf(a) - timeOf(b)).map(withFlag);
  // Past: every recent Brazilian result, plus the newest few of anyone.
  const newest = values.sort((a, b) => endOf(b) - endOf(a));
  const cutoff = Date.now() - PAST_KEEP_MS;
  const keep = new Set(newest.slice(0, PAST_GLOBAL).map((m) => m.id));
  for (const match of newest) if (endOf(match) >= cutoff && isBrazilianMatch(match)) keep.add(match.id);
  const fighting = getFighting("past");
  return [...newest.filter((m) => keep.has(m.id)).slice(0, PAST_MAX - fighting.length), ...fighting].sort((a, b) => endOf(b) - endOf(a)).map(withFlag);
}

/** Every match we saw ending lately, not only the few getList("past") shows (server/push/dispatch.js). */
export function getEnded() {
  return [...lists.past.values(), ...getFightingEnded()].map((match) => withFlag(match));
}

export function getVersion(occurrence) {
  return versions[occurrence] + fightingVersion() + streamsVersion();
}

export function getMatch(id) {
  for (const occurrence of ["running", "upcoming", "past"]) {
    const match = lists[occurrence].get(id);
    if (match) return withFlag(match);
  }
  const fighting = getFightingMatch(id);
  return fighting ? withFlag(fighting) : null;
}

// ---- Writing ------------------------------------------------------------------------------

const hasBothOpponents = (match) => (match.opponents || []).filter((o) => o?.opponent?.id).length === 2;

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    writeJson(FILE, {
      refreshedAt,
      lastModified,
      running: [...lists.running.values()],
      upcoming: [...lists.upcoming.values()],
      past: [...lists.past.values()],
    });
  }, 3000);
}

function prunePast() {
  // Keep enough to answer getList: recent Brazilian results and a margin of global ones.
  const newest = [...lists.past.values()].sort((a, b) => endOf(b) - endOf(a));
  const cutoff = Date.now() - PAST_KEEP_MS;
  newest.forEach((match, index) => {
    if (index >= 40 && !(endOf(match) >= cutoff && isBrazilianMatch(match))) lists.past.delete(match.id);
  });
}

// A live match whose page is worth keeping (a Brazilian side or an S-tier event) gets its lineups
// loaded once, so the archive keeps who played even if no visitor opened the match.
function loadLineupsOf(match) {
  if (match.status !== "running" || peekRosters(match)) return;
  if (!isBrazilianMatch(match) && match.tournament?.tier !== "s") return;
  const key = rosterKeyOf(match);
  if (key) getRosters(...key).catch((error) => console.warn(`[live] lineups of ${match.id}: ${error.message}`));
}

/** Puts one changed match where its status says it belongs. Returns the lists it touched. */
function place(match) {
  archiveMatch(match);
  loadLineupsOf(match);
  const touched = new Set();
  const wasShown = lists.running.has(match.id) || lists.upcoming.has(match.id);
  for (const [occurrence, map] of Object.entries(lists)) {
    if (map.delete(match.id)) touched.add(occurrence);
  }
  let target = null;
  if (match.status === "running") target = "running";
  else if (match.status === "not_started" && hasBothOpponents(match)) target = "upcoming";
  else if (match.status === "finished" && (wasShown || isBrazilianMatch(match))) target = "past";
  if (target) {
    lists[target].set(match.id, match);
    touched.add(target);
  }
  return touched;
}

function bump(occurrences) {
  for (const occurrence of occurrences) versions[occurrence]++;
  if (occurrences.size) save();
}

// Replaces a list, bumping its version only when something actually changed.
function replace(occurrence, matches) {
  const signature = (map) => [...map.values()].map((m) => `${m.id}@${m.modified_at}`).sort().join();
  const before = signature(lists[occurrence]);
  const next = new Map(matches.map((m) => [m.id, m]));
  if (occurrence === "past") for (const [id, m] of lists.past) if (!next.has(id)) next.set(id, m);
  lists[occurrence] = next;
  if (occurrence === "past") prunePast();
  return before !== signature(lists[occurrence]);
}

async function allUpcoming() {
  const matches = [];
  for (let page = 1; page <= 6; page++) {
    const { data, total } = await pandascore(
      `/matches/upcoming?filter[opponents_filled]=true&per_page=100&page=${page}`,
      { withTotal: true }
    );
    matches.push(...data);
    if (data.length < 100 || matches.length >= total) break;
  }
  return matches;
}

export async function refresh() {
  try {
    // Not awaited: the flags are computed when served, so the lists needn't wait for discovery.
    ensureBrazilianIds();
    const [running, upcoming, past] = await Promise.all([
      pandascore("/matches/running?per_page=100"),
      allUpcoming(),
      pandascore("/matches/past?filter[opponents_filled]=true&per_page=100"),
    ]);
    const changed = new Set();
    if (replace("running", running)) changed.add("running");
    if (replace("upcoming", upcoming.filter(hasBothOpponents))) changed.add("upcoming");
    if (replace("past", past.filter((m) => m.status === "finished"))) changed.add("past");
    running.forEach(loadLineupsOf);
    past.forEach(archiveMatch);
    rememberTeams([...running, ...upcoming, ...past]);
    // Not awaited either; the lists get a new version if it finds something.
    findTeamCountries([...running, ...upcoming, ...lists.past.values()]).then(
      (found) => found && bump(new Set(["running", "upcoming", "past"]))
    );
    refreshedAt = Date.now();
    const newest = [...running, ...upcoming, ...past].map((m) => m.modified_at).filter(Boolean).sort().pop();
    if (newest && (!lastModified || newest > lastModified)) lastModified = newest;
    bump(changed);
    save();
  } catch (error) {
    console.warn(`[live] refresh failed: ${error.message}`);
  }
}

export async function poll() {
  if (!lastModified) return;
  try {
    const fresh = [];
    for (let page = 1; page <= 3; page++) {
      const batch = await pandascore(`/matches?sort=-modified_at&per_page=50&page=${page}`);
      const newer = batch.filter((m) => m.modified_at > lastModified);
      fresh.push(...newer);
      if (newer.length < batch.length || batch.length < 50) break;
    }
    if (!fresh.length) return;
    lastModified = fresh[0].modified_at > lastModified ? fresh[0].modified_at : lastModified;
    const touched = new Set();
    // Oldest change first, so the newest version of a match is the one that stays.
    for (const match of fresh.reverse()) for (const occurrence of place(match)) touched.add(occurrence);
    rememberTeams(fresh);
    prunePast();
    bump(touched);
  } catch (error) {
    console.warn(`[live] poll failed: ${error.message}`);
  }
}

function pollDelay() {
  if (lists.running.size) return POLL_FAST_MS;
  const soon = Date.now() + SOON_MS;
  for (const match of lists.upcoming.values()) if (timeOf(match) <= soon) return POLL_FAST_MS;
  return POLL_SLOW_MS;
}

// ---- Jobs -----------------------------------------------------------------------------------

export function startLiveJobs() {
  stopLiveJobs();
  // Loads the saved Brazilian ids right away (a dev reload starts with empty memory), and
  // rediscovers them if they are a day old.
  ensureBrazilianIds();
  const saved = readJson(FILE);
  if (saved) {
    for (const occurrence of Object.keys(lists)) {
      lists[occurrence] = new Map((saved[occurrence] || []).map((m) => [m.id, m]));
    }
    refreshedAt = saved.refreshedAt || 0;
    lastModified = saved.lastModified || null;
    // Results saved before the archive existed (or before a crash) get archived too; unchanged
    // ones are skipped.
    lists.past.forEach(archiveMatch);
  }

  const stale = Date.now() - refreshedAt >= REFRESH_MS;
  const firstRefresh = setTimeout(refresh, stale ? 0 : REFRESH_MS - (Date.now() - refreshedAt));
  const everyRefresh = setInterval(refresh, REFRESH_MS);
  timers.push(firstRefresh, everyRefresh);
  // When restored from disk the poll catches up from the saved lastModified; a list more than
  // three pages behind is fixed by the refresh above.
  const loop = () => {
    pollTimer = setTimeout(async () => {
      await poll();
      loop();
    }, pollDelay());
    pollTimer.unref?.();
  };
  loop();
  for (const timer of timers) timer.unref?.();
}

export function stopLiveJobs() {
  for (const timer of timers) {
    clearTimeout(timer);
    clearInterval(timer);
  }
  timers = [];
  clearTimeout(pollTimer);
}
