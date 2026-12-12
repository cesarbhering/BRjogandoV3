// The country of teams PandaScore has neither a logo nor a country for, from their players: the most
// common nationality. The site shows a flag where a logo is missing, and the team's initials when there
// is no country either (no players on file, or no nationality ahead of the others).
//
// Asked after each refresh of the lists, for all such teams at once (one PandaScore request per 100
// teams), and each team at most once a day. Saved to .data/live/, so a restart doesn't ask again.
import { readJson, writeJson } from "./store";

const RECHECK_MS = 24 * 60 * 60 * 1000;
const FORGET_MS = 30 * RECHECK_MS; // teams not looked up for this long have left the lists
const PER_REQUEST = 100;
const FILE = "team-countries.json";

let known = null; // team id -> { country (or null), at }
const load = () => (known ||= new Map(readJson(FILE) || []));

function mostCommon(players) {
  const counts = new Map();
  for (const player of players || []) {
    const country = player.active !== false && String(player.nationality || "").toUpperCase();
    if (country) counts.set(country, (counts.get(country) || 0) + 1);
  }
  const [first, second] = [...counts].sort((a, b) => b[1] - a[1]);
  return first && first[1] !== second?.[1] ? first[0] : null;
}

const needsCountry = ({ type, opponent }) => type !== "Player" && opponent?.id && !opponent.image_url && !opponent.location;

/** Looks up the teams of these matches that need it. Resolves to true when a country was found or changed. */
export async function findTeamCountries(matches) {
  load();
  const now = Date.now();
  const ids = new Set();
  for (const match of matches)
    for (const entry of match.opponents || [])
      if (needsCountry(entry) && now - (known.get(entry.opponent.id)?.at || 0) >= RECHECK_MS) ids.add(entry.opponent.id);
  if (!ids.size) return false;

  let changed = false;
  const all = [...ids];
  for (let i = 0; i < all.length; i += PER_REQUEST) {
    const batch = all.slice(i, i + PER_REQUEST);
    try {
      const teams = await pandascore(`/teams?filter[id]=${batch.join(",")}&per_page=${PER_REQUEST}`);
      const players = new Map(teams.map((team) => [team.id, team.players]));
      for (const id of batch) {
        const country = mostCommon(players.get(id));
        if (country !== (known.get(id)?.country ?? null)) changed = true;
        known.set(id, { country, at: now });
      }
    } catch (error) {
      console.warn(`[live] team countries: ${error.message}`); // asked again at the next refresh
    }
  }
  for (const [id, { at }] of known) if (now - at > FORGET_MS) known.delete(id);
  writeJson(FILE, [...known]);
  return changed;
}

/** The match with the found countries as its teams' location. Applied when served, never stored. */
export function withCountries(match) {
  if (!match?.opponents?.some((entry) => needsCountry(entry) && load().get(entry.opponent.id)?.country)) return match;
  return {
    ...match,
    opponents: match.opponents.map((entry) => {
      const country = needsCountry(entry) && known.get(entry.opponent.id)?.country;
      return country ? { ...entry, opponent: { ...entry.opponent, location: country } } : entry;
    }),
  };
}
