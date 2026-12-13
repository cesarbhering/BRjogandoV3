// The Counter-Strike world ranking: the Valve Regional Standings, which Valve publishes on GitHub about
// once a month (github.com/ValveSoftware/counter-strike_regional_standings, live/<year>/standings_global_*.md).
//
// Two files are read, the newest and the one before it, so a page can say how many places a team moved.
// Looked for once a day (two or three small requests) and kept in .data/live/. The repository states no license:
// we show positions only, and credit Valve with a link wherever we do.
//
// Valve lists each team's players, so a team spelled another way (PandaScore's "MIBR female", Valve's "MIBR fe") is
// still found, by its squad. The same lists are our Counter-Strike squads (server/live/csSquads.js).
import { readJson, writeJson } from "./store.js";

const REPO = "ValveSoftware/counter-strike_regional_standings";
const CHECK_MS = 24 * 60 * 60 * 1000;
const RETRY_MS = 60 * 60 * 1000;
const FILE = "cs-ranking.json";
const SAME_SQUAD = 3; // players in common that make it the same team (the rule of the events themselves)

export const RANKING_URL = `https://github.com/${REPO}`;

let ranking = null; // { checkedAt, date: "YYYY-MM-DD", teams: [{ rank, name, players }], previous: [the same] }
let timer = null;

// ---- Reading Valve's files ------------------------------------------------------------------

/** The table of a standings file: [{ rank, name, players: [nickname] }]. */
export function parseStandings(markdown) {
  const teams = [];
  for (const line of markdown.split("\n")) {
    const row = line.match(/^\|\s*(\d+)\s*\|\s*\d+\s*\|\s*(.+?)\s*\|\s*(.*?)\s*\|/);
    if (row) teams.push({ rank: Number(row[1]), name: row[2], players: row[3].split(",").map((p) => p.trim()).filter(Boolean) });
  }
  return teams;
}

const plain = (text) => String(text || "").toLowerCase().normalize("NFKD");
const nameKey = (name) => plain(name).replace(/[^\p{L}\p{N}]/gu, "");
/** Nicknames are compared without the dashes and underscores people put around them ("huNter-", "slaxz-"). */
export const nicknameKey = (nickname) => plain(nickname).replace(/[^\p{L}\p{N}]/gu, "") || plain(nickname);

/**
 * The row of a team in a standings table, or null: the team with that name or, when none has it, the one with
 * most of its players. The name comes first because Valve's squad is the one we trust: ours may be out of date.
 */
export function findInStandings(teams, { name, players = [] }) {
  const squad = new Set(players.map(nicknameKey));
  let best = null;
  for (const team of teams || []) {
    const shared = team.players.filter((p) => squad.has(nicknameKey(p))).length;
    const sameName = nameKey(team.name) === nameKey(name);
    if (!sameName && shared < SAME_SQUAD) continue;
    const score = shared + (sameName ? 100 : 0);
    if (!best || score > best.score) best = { score, team };
  }
  return best?.team || null;
}

async function get(url) {
  const response = await fetch(url, {
    headers: { "user-agent": "BRjogandoBot/1.0 (+https://brjogando.com.br)" },
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 404) return null; // a year that has no folder yet
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response;
}

async function listFiles(year) {
  const response = await get(`https://api.github.com/repos/${REPO}/contents/live/${year}`);
  const entries = response ? await response.json() : [];
  return entries.map((e) => e.name).filter((name) => /^standings_global_\d{4}_\d{2}_\d{2}\.md$/.test(name)).map((name) => `${year}/${name}`);
}

async function readStandings(path) {
  const response = path && (await get(`https://raw.githubusercontent.com/${REPO}/main/live/${path}`));
  return response ? parseStandings(await response.text()) : [];
}

async function refreshRanking() {
  const year = new Date().getUTCFullYear();
  let files = (await listFiles(year)).sort();
  if (files.length < 2) files = [...(await listFiles(year - 1)).sort(), ...files];
  const [before, newest] = [files.at(-2), files.at(-1)];
  const date = newest?.match(/(\d{4})_(\d{2})_(\d{2})\.md$/)?.slice(1).join("-");
  if (!date) throw new Error("no standings file found");
  if (date !== ranking?.date) {
    const [teams, previous] = await Promise.all([readStandings(newest), readStandings(before)]);
    if (teams.length < 20) throw new Error(`only ${teams.length} teams read from ${newest}`); // the format changed
    ranking = { date, teams, previous };
    console.info(`[ranking] Valve's standings of ${date}: ${teams.length} teams`);
  }
  ranking.checkedAt = Date.now();
  writeJson(FILE, ranking);
}

// ---- What the pages ask ---------------------------------------------------------------------

/** A team's row in the newest standings ({ rank, name, players: [nickname] }), or null. */
export const standingOf = (team) => findInStandings(ranking?.teams, team);

/** Changes when there are new standings. */
export const rankingDate = () => ranking?.date || null;

/** { rank, moved (places gained, negative when lost, null when it wasn't ranked), date, url } or null. */
export function rankOf(team) {
  const row = standingOf(team);
  if (!row) return null;
  // The squad in Valve's own newest file finds the same team in the one before.
  const before = findInStandings(ranking.previous, row);
  return { rank: row.rank, moved: before ? before.rank - row.rank : null, date: ranking.date, url: RANKING_URL };
}

// ---- Job ------------------------------------------------------------------------------------

export function startRankingJob() {
  stopRankingJob();
  ranking = readJson(FILE);
  const check = async () => {
    let next = CHECK_MS;
    try {
      await refreshRanking();
    } catch (error) {
      console.warn(`[ranking] ${error.message}`); // the last one read stays
      next = RETRY_MS;
    }
    timer = setTimeout(check, next);
    timer.unref?.();
  };
  timer = setTimeout(check, Math.max(0, (ranking?.checkedAt || 0) + CHECK_MS - Date.now()));
  timer.unref?.();
}

export function stopRankingJob() {
  clearTimeout(timer);
}
