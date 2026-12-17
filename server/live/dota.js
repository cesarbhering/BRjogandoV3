// Dota 2, game by game and live, from OpenDota (api.opendota.com, free, no key). One of the sources of
// server/live/gameDetails.js, which decides when to look, stores what is found and answers the pages.
//
// The game being played comes from Valve's live league games (Steam Web API, with STEAM_API_KEY: each player's numbers and
// the bans too) and from OpenDota's list of live games (kills, gold lead and heroes), both read once a minute while a Dota
// match is live; Valve's wins when both have it. Neither has history, so the graph starts when we first saw the game.
//
// A finished game is found in OpenDota's list of pro games, which leaves out the smaller leagues. For those, what we saw
// live is kept (SEEN_FILE: the game ids and Valve's league id of each match), and the league's games come from Valve
// (GetMatchHistory), each checked on OpenDota by its length.
import { steam, hasSteamKey } from "../utils/steam";
import { addReading, findLiveGame, fromLeagueGames, leagueCandidates, toDetails } from "./dotaMatch";
import { findGames } from "./gameMatch";
import { getList } from "./matches";
import { readJson, writeJson } from "./store";

const OLDEST_MS = 60 * 24 * 60 * 60 * 1000; // older matches aren't looked up: their list is read page by page
const LIVE_MS = 60 * 1000;
const LIVE_STALE_MS = 6 * 60 * 1000; // not updated for this long: over, or lost
const INDEX_FRESH_MS = 2 * 60 * 1000;
const INDEX_PAGES = 20; // at most, per lookup: 100 games each, about two days
const INDEX_FILE = "dota-index.json";
const HEROES_FILE = "dota-heroes.json";
const HEROES_MS = 7 * 24 * 60 * 60 * 1000;
const SEEN_FILE = "dota-seen.json";
const VALVE_CREDIT = { name: "Valve (Steam Web API)", url: "https://steamcommunity.com/dev" };
// Valve's own pictures, from where the game's site loads them.
const HERO_IMAGES = "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/";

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

// ---- The source ---------------------------------------------------------------------------------

export const dota = {
  slug: "dota-2",
  credit: { name: "OpenDota", url: "https://www.opendota.com/matches/" },
  oldestMs: OLDEST_MS,
  // How long after the last try a game not found (or whose replay OpenDota hadn't read) is tried again, then never.
  // A game can take an hour to get into their list, so most tries are in the first two.
  retryMs: [0, 3, 5, 8, 12, 20, 30, 45, 6 * 60, 24 * 60].map((minutes) => minutes * 60_000),

  /** Map(position -> details) of the games found. */
  async find(match, games) {
    await loadHeroes();
    const first = Math.min(...games.map((g) => Date.parse(g.begin_at))) / 1000;
    const list = (await proGames(first - 3600)).map((g) => ({ id: g.id, start: g.start, seconds: g.seconds, teams: [g.radiant, g.dire] }));
    const ids = findGames(match, list);
    const seen = seenOf(match.id);
    const found = new Map();
    const read = async (id, game) => {
      try {
        const raw = await opendota(`/matches/${id}`);
        const details = Math.abs(raw.duration - game.length) <= 2 ? toDetails(raw, game, match) : null;
        if (details) found.set(game.position, details);
        return !!details;
      } catch (error) {
        console.warn(`[dota] game ${id}: ${error.message}`); // the other games still count
        return false;
      }
    };
    const missing = [];
    for (const game of games) {
      // Not in their list (yet), but seen live: that one's id is known.
      const id = ids.get(game.position) || seen?.ids[game.position];
      if (!id || !(await read(id, game))) missing.push(game);
    }
    // A smaller league: its games from Valve, when we know which league it is.
    if (missing.length && seen?.league && hasSteamKey()) {
      try {
        const history = await steam("/IDOTA2Match_570/GetMatchHistory/v1/", { league_id: seen.league, matches_requested: 100 });
        const taken = new Set([...found.values()].map((d) => d.sourceId));
        for (const game of missing.filter((g) => g.length)) {
          for (const id of leagueCandidates(history?.result?.matches, Date.parse(game.begin_at) / 1000, taken))
            if (await read(id, game)) {
              taken.add(id);
              break;
            }
        }
      } catch (error) {
        console.warn(`[dota] Valve's league ${seen.league}: ${error.message}`);
      }
    }
    return found;
  },

  /** Nothing more to look for: the gold comes once the replay was read, the rest already shows meanwhile. */
  isComplete: (details) => !!details.gold,

  /** { name, image } of a hero, or null. */
  icon(id) {
    heroes ||= readJson(HEROES_FILE);
    const hero = heroes?.byId[id];
    return hero ? { name: hero.name, image: `${HERO_IMAGES}${hero.slug}.png` } : null;
  },

  live: (matchId) => liveGame(matchId),
};

// ---- The games being played -------------------------------------------------------------------------

const liveGames = new Map(); // match id -> findLiveGame's, with gold: { start, values }
const SEEN_MAX = 200;
let seenLive = null; // Map(match id -> { league, ids: { position: game id } }), kept in SEEN_FILE across restarts

function seenOf(matchId) {
  seenLive ||= new Map(readJson(SEEN_FILE) || []);
  return seenLive.get(matchId) || null;
}

function see(matchId, game) {
  const before = seenOf(matchId);
  const now = { league: game.leagueId || before?.league || null, ids: { ...before?.ids, [game.position]: game.sourceId } };
  if (JSON.stringify(now) === JSON.stringify(before)) return; // once a minute, nearly always the same
  seenLive.delete(matchId); // newest last, so the oldest go first
  seenLive.set(matchId, now);
  while (seenLive.size > SEEN_MAX) seenLive.delete(seenLive.keys().next().value);
  writeJson(SEEN_FILE, [...seenLive]);
}

function liveGame(matchId) {
  const game = liveGames.get(matchId);
  return game && Date.now() - game.at < LIVE_STALE_MS ? game : null;
}

async function readLive() {
  const matches = getList("running").filter((m) => m.videogame?.slug === "dota-2");
  for (const id of liveGames.keys()) if (!matches.some((m) => m.id === id)) liveGames.delete(id);
  if (!matches.some((m) => (m.games || []).some((g) => g.status === "running"))) return;
  try {
    await loadHeroes();
    // Each source on its own: one failing leaves the other.
    const [valve, open] = await Promise.all([
      hasSteamKey()
        ? steam("/IDOTA2Match_570/GetLiveLeagueGames/v1/")
            .then((answer) => fromLeagueGames(answer?.result?.games))
            .catch((error) => (console.warn(`[dota] Valve's live games: ${error.message}`), []))
        : [],
      opendota("/live").catch((error) => (console.warn(`[dota] OpenDota's live games: ${error.message}`), [])),
    ]);
    const live = [...valve, ...open];
    if (!live.length) return; // the last reading stays until it's stale
    for (const match of matches) {
      const game = findLiveGame(match, live);
      if (!game) continue;
      const before = liveGames.get(match.id);
      const gold = addReading(before?.sourceId === game.sourceId ? before.gold : null, game.seconds, game.lead);
      liveGames.set(match.id, { ...game, gold, credit: game.valve ? VALVE_CREDIT : null });
      see(match.id, game);
    }
  } catch (error) {
    console.warn(`[dota] live games: ${error.message}`); // the last reading stays until it's stale
  }
}

// ---- Job ----------------------------------------------------------------------------------------

let timer = null;

export function startLiveDotaJob() {
  stopLiveDotaJob();
  const loop = async () => {
    await readLive();
    timer = setTimeout(loop, LIVE_MS);
    timer.unref?.();
  };
  timer = setTimeout(loop, 10_000);
  timer.unref?.();
}

export function stopLiveDotaJob() {
  clearTimeout(timer);
}
