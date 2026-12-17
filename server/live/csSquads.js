// Counter-Strike squads come from Valve (owner, 2026-12-13): the five players listed in its standings
// (server/live/csRanking.js), which are right more often than PandaScore's rosters (a coach listed as a player,
// transfers missing). PandaScore still gives each player's photo, real name and nationality, and its own
// roster is what we use when Valve doesn't list the team or its file couldn't be read.
//
// A player PandaScore still has in another team is looked up by nickname: one request for all the missing ones
// of a team, remembered for a day. One it doesn't know stays with the nickname alone (id: null).
import { nicknameKey, standingOf } from "./csRanking.js";

export const CS_VIDEOGAME_ID = 3; // PandaScore's
const LOOKUP_MS = 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 2000;
const lookups = new Map(); // nickname -> { at, player (or null) }

async function findPlayers(nicknames, teamId) {
  const now = Date.now();
  const unknown = nicknames.filter((name) => now - (lookups.get(name)?.at || 0) >= LOOKUP_MS);
  if (unknown.length) {
    try {
      const names = unknown.map(encodeURIComponent).join(",");
      const players = await pandascore(`/players?filter[name]=${names}&filter[videogame_id]=${CS_VIDEOGAME_ID}&per_page=50`);
      for (const name of unknown) {
        // Nicknames repeat: the one already in this team, else the only one there is, else nobody.
        const same = players.filter((p) => p.name === name);
        const player = same.find((p) => p.current_team?.id === teamId) || (same.length === 1 ? same[0] : null);
        lookups.set(name, { at: now, player });
        if (lookups.size > MAX_ENTRIES) lookups.delete(lookups.keys().next().value);
      }
    } catch (error) {
      console.warn(`[squads] ${error.message}`); // the nicknames alone, and asked again next time
    }
  }
  return new Map(nicknames.map((name) => [name, lookups.get(name)?.player || null]));
}

/** Valve's nicknames as PandaScore players, in Valve's order. find(nicknames) resolves the ones not in `known`. */
export async function mergeSquad(nicknames, known, find) {
  const byName = new Map(known.map((player) => [nicknameKey(player.name), player]));
  const missing = nicknames.filter((name) => !byName.has(nicknameKey(name)));
  const found = missing.length ? await find(missing) : new Map();
  return nicknames.map((name) => ({ ...(byName.get(nicknameKey(name)) || found.get(name) || { id: null }), name, active: true }));
}

/** A PandaScore team with Valve's squad as its players, or as it came when Valve doesn't list it. */
export async function withValveSquad(team) {
  if (!team) return team;
  const players = team.players || [];
  const row = standingOf({ name: team.name, players: players.filter((p) => p.active !== false).map((p) => p.name) });
  if (!row?.players.length) return team;
  return { ...team, players: await mergeSquad(row.players, players, (names) => findPlayers(names, team.id)) };
}
