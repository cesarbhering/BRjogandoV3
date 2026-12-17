// Matches game by game, with what PandaScore's free plan doesn't have: heroes or champions, bans, players. Each game title
// has its source: OpenDota for Dota 2 (dota.js), Leaguepedia for League of Legends (lol.js), credited wherever it shows.
//
// A job looks every few minutes at series that are live or ended lately and reads each finished game once. An older match
// is looked up when somebody opens it. What is found stays in our database (table game_details), so nothing is asked
// twice. Smaller events are often missing at the source: after a few tries we stop looking.
import { deflateSync, inflateSync } from "node:zlib";
import { openChatDb } from "../chat/db";
import { listArchivedByGame } from "./archive";
import { dota, startLiveDotaJob, stopLiveDotaJob } from "./dota";
import { gamesToFind } from "./gameMatch";
import { lol, startLiveLolJob, stopLiveLolJob } from "./lol";
import { getList } from "./matches";

const JOB_MS = 4 * 60 * 1000;
const RECENT_MS = 3 * 24 * 60 * 60 * 1000;
const SOON_MS = 2 * 60 * 60 * 1000; // a page says "on its way" while the next try is within this

const SOURCES = new Map([dota, lol].map((source) => [source.slug, source]));
const sourceOf = (match) => SOURCES.get(match?.videogame?.slug) || null;
const db = () => openChatDb(useRuntimeConfig().chatDbPath);

const rowsOf = (matchId) => new Map(db().prepare("SELECT position, data, complete, tries, checked_at FROM game_details WHERE match_id = ?").all(matchId).map((r) => [r.position, r]));

/** The games still worth looking for now. */
function dueGames(match, source, rows = rowsOf(match.id), now = Date.now()) {
  return gamesToFind(match).filter((game) => {
    const row = rows.get(game.position);
    if (!row) return now - Date.parse(game.begin_at) < source.oldestMs;
    return !row.complete && row.tries < source.retryMs.length && now - row.checked_at >= source.retryMs[row.tries];
  });
}

const working = new Map(); // match id -> promise

async function lookUp(match, source) {
  const due = dueGames(match, source);
  if (!due.length) return;
  const found = await source.find(match, due);
  const save = db().prepare(
    `INSERT INTO game_details (match_id, position, data, complete, tries, checked_at) VALUES (?, ?, ?, ?, 1, ?)
     ON CONFLICT (match_id, position) DO UPDATE SET data = COALESCE(excluded.data, data), complete = excluded.complete,
       tries = tries + 1, checked_at = excluded.checked_at`
  );
  for (const { position } of due) {
    const details = found.get(position);
    save.run(match.id, position, details ? deflateSync(JSON.stringify(details)) : null, details && source.isComplete(details) ? 1 : 0, Date.now());
  }
}

function startLookUp(match, source) {
  if (!working.has(match.id))
    working.set(
      match.id,
      lookUp(match, source)
        .catch((error) => console.warn(`[games] match ${match.id}: ${error.message}`))
        .finally(() => working.delete(match.id))
    );
  return working.get(match.id);
}

/**
 * { games, live, heroes, pending, source }: what we know of a match's finished games and, when the source has it, of the one
 * being played, with the heroes that appear in them. Null for a game title without a source.
 * waitMs: how long to wait for a lookup when something is missing (0: answer now, and look in the background).
 * pending: something may still turn up.
 */
export async function getGameDetails(match, waitMs = 0) {
  const source = sourceOf(match);
  if (!source) return null;
  if (dueGames(match, source).length) {
    const work = startLookUp(match, source);
    if (waitMs) await Promise.race([work, new Promise((resolve) => setTimeout(resolve, waitMs))]);
  }
  const rows = rowsOf(match.id);
  const games = [...rows.values()]
    .filter((row) => row.data)
    .map((row) => JSON.parse(inflateSync(row.data).toString("utf8")))
    .sort((a, b) => a.position - b.position);
  const playing = match.status === "running" ? source.live?.(match.id) : null;
  const live = playing && !games.some((g) => g.position === playing.position) ? playing : null;
  const used = new Set([...games, ...(live ? [live] : [])].flatMap((g) => g.sides.flatMap((s) => [...(s.bans || []), ...s.players.map((p) => p.hero)])));
  return {
    games,
    live,
    heroes: Object.fromEntries([...used].map((id) => [id, id ? source.icon(id) : null]).filter(([, icon]) => icon)),
    pending: gamesToFind(match).some((g) => {
      const row = rows.get(g.position);
      // Never looked for: being looked for now, or the source refused us for a moment.
      return row ? !row.complete && row.tries < source.retryMs.filter((ms) => ms <= SOON_MS).length : Date.now() - Date.parse(g.begin_at) < source.oldestMs;
    }),
    source: source.credit,
  };
}

// ---- Job ------------------------------------------------------------------------------------------

let timer = null;

async function sweep() {
  const since = Date.now() - RECENT_MS;
  for (const source of SOURCES.values())
    try {
      const live = getList("running").filter((m) => sourceOf(m) === source);
      const recent = listArchivedByGame(source.slug, 60).filter((m) => Date.parse(m.end_at || m.begin_at || 0) >= since);
      for (const match of [...live, ...recent]) if (dueGames(match, source).length) await startLookUp(match, source);
    } catch (error) {
      console.warn(`[games] ${source.slug}: ${error.message}`);
    }
}

export function startGameDetailsJob() {
  stopGameDetailsJob();
  const loop = async () => {
    await sweep();
    timer = setTimeout(loop, JOB_MS);
    timer.unref?.();
  };
  timer = setTimeout(loop, 90_000); // the match lists first
  timer.unref?.();
  startLiveDotaJob();
  startLiveLolJob();
}

export function stopGameDetailsJob() {
  clearTimeout(timer);
  stopLiveDotaJob();
  stopLiveLolJob();
}
