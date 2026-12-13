// Dota 2, game by game: heroes, bans, players and gold, which PandaScore's free plan doesn't have. From OpenDota
// (api.opendota.com, free, no key), credited with a link wherever it shows. How a game is found: dotaMatch.js.
//
// The game being played comes from OpenDota's list of live games, read once a minute while a Dota match is live: kills,
// gold lead and heroes. It has no history, so the graph starts when we first saw the game.
//
// A job looks every few minutes at Dota series that are live or ended lately and reads each finished game once
// (about 25 a day). An older match is looked up when somebody opens it. What is found stays in our database
// (table game_details), so nothing is asked twice. Smaller events often aren't on OpenDota: after a few tries
// we stop looking.
import { deflateSync, inflateSync } from "node:zlib";
import { openChatDb } from "../chat/db";
import { listArchivedByGame } from "./archive";
import { addReading, findGames, findLiveGame, gamesToFind, toDetails } from "./dotaMatch";
import { getList } from "./matches";
import { readJson, writeJson } from "./store";

const JOB_MS = 4 * 60 * 1000;
const LIVE_MS = 60 * 1000;
const LIVE_STALE_MS = 6 * 60 * 1000; // not updated for this long: over, or lost
const RECENT_MS = 48 * 60 * 60 * 1000;
const OLDEST_MS = 60 * 24 * 60 * 60 * 1000; // older matches aren't looked up
const INDEX_FRESH_MS = 2 * 60 * 1000;
const INDEX_PAGES = 20; // at most, per lookup: 100 games each, about two days
const INDEX_FILE = "dota-index.json";
const HEROES_FILE = "dota-heroes.json";
const HEROES_MS = 7 * 24 * 60 * 60 * 1000;
// How long after the last try a game not found (or whose replay OpenDota hadn't read) is tried again, then never.
const RETRY_MS = [0, 3, 10, 60, 6 * 60, 24 * 60].map((minutes) => minutes * 60_000);

const db = () => openChatDb(useRuntimeConfig().chatDbPath);
export const isDota = (match) => match?.videogame?.slug === "dota-2";

// ---- OpenDota's list of professional games ----------------------------------------------------
// Newest first, without holes: new pages are read until one reaches what we have, older ones from where we stopped.

let index = null; // { at, games: [{ id, start, seconds, radiant, dire }] }
let reading = null;

const readPage = async (before) =>
  (await opendota(`/proMatches${before ? `?less_than_match_id=${before}` : ""}`)).map((m) => ({ id: m.match_id, start: m.start_time, seconds: m.duration, radiant: m.radiant_name, dire: m.dire_name }));

async function readIndex(since) {
  index ||= readJson(INDEX_FILE) || { at: 0, games: [] };
  let pages = 0;
  if (Date.now() - index.at >= INDEX_FRESH_MS) {
    const newest = index.games[0]?.id || Infinity;
    let fresh = [];
    let joined = false;
    while (!joined && pages < INDEX_PAGES) {
      const page = await readPage(fresh.at(-1)?.id);
      pages++;
      fresh.push(...page.filter((g) => newest === Infinity || g.id > newest));
      joined = newest === Infinity || !page.length || page.some((g) => g.id <= newest);
    }
    // After very long without running, the old part can't be joined: start from the new one.
    index = { at: Date.now(), games: joined ? [...fresh, ...index.games] : fresh };
  }
  while (index.games.length && index.games.at(-1).start > since && pages < INDEX_PAGES) {
    const page = await readPage(index.games.at(-1).id);
    pages++;
    if (!page.length) break;
    index.games.push(...page);
  }
  if (pages) {
    const oldest = (Date.now() - OLDEST_MS) / 1000 - 86_400;
    index.games = index.games.filter((g) => g.start >= oldest);
    writeJson(INDEX_FILE, index);
  }
  return index.games;
}

// One reading at a time, so two lookups never read the same pages.
async function proGames(since) {
  while (reading) await reading.catch(() => {});
  reading = readIndex(since).finally(() => (reading = null));
  return reading;
}

// ---- Heroes -----------------------------------------------------------------------------------

let heroes = null; // { at, byId: { id: { name, slug } } }

async function loadHeroes() {
  heroes ||= readJson(HEROES_FILE);
  if (heroes && Date.now() - heroes.at < HEROES_MS) return;
  try {
    const list = await opendota("/heroes");
    heroes = { at: Date.now(), byId: Object.fromEntries(list.map((h) => [h.id, { name: h.localized_name, slug: h.name.replace("npc_dota_hero_", "") }])) };
    writeJson(HEROES_FILE, heroes);
  } catch (error) {
    if (!heroes) throw error; // the old list does; a new hero is rare
  }
}

// ---- A match's games ----------------------------------------------------------------------------

const rowsOf = (matchId) => new Map(db().prepare("SELECT position, data, complete, tries, checked_at FROM game_details WHERE match_id = ?").all(matchId).map((r) => [r.position, r]));

/** The games still worth looking for now. */
function dueGames(match, rows = rowsOf(match.id), now = Date.now()) {
  return gamesToFind(match).filter((game) => {
    const row = rows.get(game.position);
    if (!row) return now - Date.parse(game.begin_at) < OLDEST_MS;
    return !row.complete && row.tries < RETRY_MS.length && now - row.checked_at >= RETRY_MS[row.tries];
  });
}

const working = new Map(); // match id -> promise

async function lookUp(match) {
  const due = dueGames(match);
  if (!due.length) return;
  await loadHeroes();
  const first = Math.min(...due.map((g) => Date.parse(g.begin_at))) / 1000;
  const found = findGames(match, await proGames(first - 3600));
  const save = db().prepare(
    `INSERT INTO game_details (match_id, position, data, complete, tries, checked_at) VALUES (?, ?, ?, ?, 1, ?)
     ON CONFLICT (match_id, position) DO UPDATE SET data = COALESCE(excluded.data, data), complete = excluded.complete,
       tries = tries + 1, checked_at = excluded.checked_at`
  );
  for (const game of due) {
    const id = found.get(game.position);
    const details = id ? toDetails(await opendota(`/matches/${id}`), game, match) : null;
    // Complete with the gold, which comes once the replay was read; the rest already shows meanwhile.
    save.run(match.id, game.position, details ? deflateSync(JSON.stringify(details)) : null, details?.gold ? 1 : 0, Date.now());
  }
}

function startLookUp(match) {
  if (!working.has(match.id))
    working.set(
      match.id,
      lookUp(match)
        .catch((error) => console.warn(`[dota] match ${match.id}: ${error.message}`))
        .finally(() => working.delete(match.id))
    );
  return working.get(match.id);
}

/**
 * { games, live, heroes, pending }: what we know of a Dota match's finished games, with the heroes that appear in them.
 * waitMs: how long to wait for a lookup when something is missing (0: answer now, and look in the background).
 * pending: something may still turn up.
 */
export async function getDotaGames(match, waitMs = 0) {
  if (dueGames(match).length) {
    const work = startLookUp(match);
    if (waitMs) await Promise.race([work, new Promise((resolve) => setTimeout(resolve, waitMs))]);
  }
  const rows = rowsOf(match.id);
  const games = [...rows.values()]
    .filter((row) => row.data)
    .map((row) => JSON.parse(inflateSync(row.data).toString("utf8")))
    .sort((a, b) => a.position - b.position);
  heroes ||= readJson(HEROES_FILE);
  const live = match.status === "running" ? liveGame(match.id) : null;
  const used = new Set([...games, ...(live ? [live] : [])].flatMap((g) => g.sides.flatMap((s) => [...(s.bans || []), ...s.players.map((p) => p.hero)])));
  return {
    games,
    live: live && !games.some((g) => g.position === live.position) ? live : null,
    heroes: Object.fromEntries([...used].filter((id) => heroes?.byId[id]).map((id) => [id, heroes.byId[id]])),
    pending: gamesToFind(match).some((g) => {
      const row = rows.get(g.position);
      return row ? !row.complete && row.tries < 4 : working.has(match.id);
    }),
  };
}

// ---- The games being played -------------------------------------------------------------------------

const liveGames = new Map(); // match id -> findLiveGame's, with gold: { start, values }

function liveGame(matchId) {
  const game = liveGames.get(matchId);
  return game && Date.now() - game.at < LIVE_STALE_MS ? game : null;
}

async function readLive() {
  const matches = getList("running").filter(isDota);
  for (const id of liveGames.keys()) if (!matches.some((m) => m.id === id)) liveGames.delete(id);
  if (!matches.some((m) => (m.games || []).some((g) => g.status === "running"))) return;
  try {
    await loadHeroes();
    const live = await opendota("/live");
    for (const match of matches) {
      const game = findLiveGame(match, live);
      if (!game) continue;
      const before = liveGames.get(match.id);
      const gold = addReading(before?.sourceId === game.sourceId ? before.gold : null, game.seconds, game.lead);
      liveGames.set(match.id, { ...game, gold });
    }
  } catch (error) {
    console.warn(`[dota] live games: ${error.message}`); // the last reading stays until it's stale
  }
}

// ---- Jobs -------------------------------------------------------------------------------------------

let timer = null;
let liveTimer = null;

async function sweep() {
  try {
    const since = Date.now() - RECENT_MS;
    const recent = listArchivedByGame("dota-2", 40).filter((m) => Date.parse(m.end_at || m.begin_at || 0) >= since);
    for (const match of [...getList("running").filter(isDota), ...recent]) if (dueGames(match).length) await startLookUp(match);
  } catch (error) {
    console.warn(`[dota] ${error.message}`);
  }
}

export function startDotaJob() {
  stopDotaJob();
  const loop = async () => {
    await sweep();
    timer = setTimeout(loop, JOB_MS);
    timer.unref?.();
  };
  timer = setTimeout(loop, 90_000); // the match lists first
  timer.unref?.();
  const liveLoop = async () => {
    await readLive();
    liveTimer = setTimeout(liveLoop, LIVE_MS);
    liveTimer.unref?.();
  };
  liveTimer = setTimeout(liveLoop, 10_000);
  liveTimer.unref?.();
}

export function stopDotaJob() {
  clearTimeout(timer);
  clearTimeout(liveTimer);
}
