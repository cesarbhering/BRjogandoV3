// One match by id: from the live lists when it's there, otherwise one PandaScore request cached for
// a minute (a shared link can bring many visitors at once). Used by /api/matches/<id>.
import { getMatch } from "./matches";
import { isBrazilianMatch } from "./brazil";

const CACHE_MS = 60 * 1000;
const MAX_ENTRIES = 500;
const cache = new Map(); // id -> { at, promise }

/** Resolves to the match (with .brazilian), or throws PandaScoreError (404 for an unknown id). */
export async function findMatch(id) {
  const live = getMatch(id);
  if (live) return live;
  let hit = cache.get(id);
  if (!hit || Date.now() - hit.at >= CACHE_MS) {
    hit = { at: Date.now(), promise: pandascore(`/matches/${id}`) };
    cache.set(id, hit);
    if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
  }
  try {
    const match = await hit.promise;
    return { ...match, brazilian: isBrazilianMatch(match) };
  } catch (error) {
    cache.delete(id);
    throw error;
  }
}
