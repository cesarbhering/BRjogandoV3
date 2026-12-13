// Which teams and players are Brazilian, found from PandaScore instead of hand-kept id lists.
//
// - Every player with nationality BR (about 2,400, 25 pages): their ids (for one-on-one games like
//   StarCraft, where the opponents are players) and their current teams' ids.
// - Every team with location BR (about 800, 8 pages), which catches Brazilian organisations whose
//   players have no nationality on file.
//
// About 35 requests, refreshed once a day and saved to disk. A match is "Brazilian" when one of its
// opponents is in these sets (see isBrazilianMatch).
import { nicknameKey, rankingDate, standingOf } from "./csRanking";
import { CS_VIDEOGAME_ID } from "./csSquads";
import { readJson, writeJson } from "./store";

const REFRESH_MS = 24 * 60 * 60 * 1000;
const FILE = "brazil-ids.json";

let teamIds = new Set();
// Counter-Strike teams that are Brazilian only by their players: team id -> { name, players: [nickname] }. Valve's squad
// decides (owner, 2026-12-13): PandaScore keeps people who left (history, in 9z). See countedTeams.
let csTeams = new Map();
let playerIds = new Set();
let updatedAt = 0;
let refreshing = null;

async function allPages(path) {
  const results = [];
  for (let page = 1; page <= 60; page++) {
    const { data, total } = await pandascore(`${path}&per_page=100&page=${page}`, { withTotal: true });
    results.push(...data);
    if (data.length < 100 || results.length >= total) break;
  }
  return results;
}

async function discover() {
  const players = await allPages("/players?filter[nationality]=BR");
  const teams = await allPages("/teams?filter[location]=BR");
  const nextTeams = new Set(teams.map((team) => team.id));
  const nextCs = new Map();
  for (const player of players) {
    const team = player.current_team;
    if (!team?.id || nextTeams.has(team.id)) continue;
    if (player.current_videogame?.id !== CS_VIDEOGAME_ID) nextTeams.add(team.id);
    else if (nextCs.has(team.id)) nextCs.get(team.id).players.push(player.name);
    else nextCs.set(team.id, { name: team.name, players: [player.name] });
  }
  teamIds = nextTeams;
  csTeams = nextCs;
  playerIds = new Set(players.map((player) => player.id));
  updatedAt = Date.now();
  writeJson(FILE, { updatedAt, teamIds: [...teamIds], playerIds: [...playerIds], csTeams: [...csTeams] });
  console.info(`[live] Brazilian ids: ${countedTeams().size} teams, ${playerIds.size} players`);
}

/** Loads the saved ids, and rediscovers them when they are missing or older than a day. */
export async function ensureBrazilianIds() {
  if (!updatedAt) {
    const saved = readJson(FILE);
    if (saved?.teamIds) {
      teamIds = new Set(saved.teamIds);
      playerIds = new Set(saved.playerIds);
      csTeams = new Map(saved.csTeams || []);
      updatedAt = saved.csTeams ? saved.updatedAt : 1; // saved before csTeams existed: look again
    }
  }
  if (Date.now() - updatedAt < REFRESH_MS) return;
  refreshing ||= discover()
    .catch((error) => console.warn(`[live] Brazilian discovery failed: ${error.message}`))
    .finally(() => (refreshing = null));
  // The first run has nothing to fall back on, so it waits; later runs refresh in the background.
  if (!teamIds.size) await refreshing;
}

/** The ids of every Brazilian team, playing lately or not. */
export function brazilianTeamIds() {
  return [...countedTeams()];
}

// teamIds, plus the Counter-Strike teams with a Brazilian in Valve's squad, or that Valve doesn't list. Worked out again
// when the ids or Valve's standings change.
let counted = { key: null, ids: new Set() };
function countedTeams() {
  const key = `${updatedAt}:${rankingDate()}`;
  if (counted.key !== key) {
    const ids = new Set(teamIds);
    for (const [id, team] of csTeams) {
      const squad = standingOf(team)?.players.map(nicknameKey);
      if (!squad || team.players.some((name) => squad.includes(nicknameKey(name)))) ids.add(id);
    }
    counted = { key, ids };
  }
  return counted.ids;
}

export function isBrazilianTeam(id) {
  return countedTeams().has(id);
}

/** True when either opponent is a Brazilian team, or a Brazilian player in a one-on-one game. */
export function isBrazilianMatch(match) {
  return (match.opponents || []).some(({ type, opponent }) =>
    opponent && (type === "Player" ? playerIds.has(opponent.id) || opponent.nationality === "BR" : countedTeams().has(opponent.id))
  );
}
