// Both teams of a match with their players: one PandaScore request per pair of teams, cached for an
// hour (rosters rarely change mid-day). Used by /api/rosters (the modal's lineups), by the live job,
// which fetches the lineups of matches worth archiving when they go live, and by the archive, which
// keeps the lineup a match was played with (server/live/archive.js). Counter-Strike squads are Valve's when it
// lists the team (server/live/csSquads.js).
import { CS_VIDEOGAME_ID, withValveSquad } from "./csSquads";

const CACHE_MS = 60 * 60 * 1000;
const MAX_ENTRIES = 2000;
const cache = new Map(); // "videogame:a:b" -> { at, teams (once loaded), promise }

const keyOf = (videogame, a, b) => `${videogame}:${Math.min(a, b)}:${Math.max(a, b)}`;
const inOrder = (teams, a, b) => [a, b].map((id) => teams.find((team) => team.id === id) || null);

/** Resolves to [teamA or null, teamB or null], in the order asked. Throws PandaScoreError. */
export async function getRosters(videogame, a, b) {
  const key = keyOf(videogame, a, b);
  let hit = cache.get(key);
  if (!hit || Date.now() - hit.at >= CACHE_MS) {
    hit = { at: Date.now(), teams: null, promise: null };
    hit.promise = pandascore(`/teams?filter[id]=${a},${b}&filter[videogame_id]=${videogame}&per_page=50`).then(
      async (teams) => (hit.teams = videogame === CS_VIDEOGAME_ID ? await Promise.all(teams.map(withValveSquad)) : teams),
      (error) => {
        if (cache.get(key) === hit) cache.delete(key); // retried next time
        throw error;
      }
    );
    cache.set(key, hit);
    if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
  }
  return inOrder(await hit.promise, a, b);
}

// The pair of a match: [videogame id, team a, team b], or null (a one-on-one game, or a team missing).
export function rosterKeyOf(match) {
  const ids = (match.opponents || []).map((o) => (o.type === "Team" || !o.type ? o.opponent?.id : null));
  const videogame = match.videogame?.id;
  return videogame && ids.length === 2 && ids[0] && ids[1] ? [videogame, ids[0], ids[1]] : null;
}

/**
 * The lineups of a match if they were loaded (even more than an hour ago: for a match that has
 * ended, those are the players it was played with). Never calls PandaScore. Null when not loaded.
 */
export function peekRosters(match) {
  const key = rosterKeyOf(match);
  const hit = key && cache.get(keyOf(...key));
  if (!hit?.teams) return null;
  const lineups = inOrder(hit.teams, key[1], key[2]);
  return lineups.some((team) => team?.players?.length) ? lineups : null;
}
