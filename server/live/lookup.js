// One match by id: from the live lists when it's there, then from the archive (matches that ended,
// server/live/archive.js), otherwise one PandaScore request cached for a minute (a shared link can
// bring many visitors, and the preview bots of every app, at once). Used by /api/matches/<id>, which
// the match modal, the match page and the share tags (usePageSeo) call.
//
// An id PandaScore doesn't know (404) is remembered for ten minutes, so links or bots asking for
// made-up ids don't spend our PandaScore budget again and again.
import { getMatch } from "./matches";
import { isBrazilianMatch } from "./brazil";
import { withGame } from "./game";
import { withCountries } from "./countries";
import { archiveMatch, getArchivedMatch } from "./archive";
import { withStreams } from "./streams";
import { isFightingId } from "#shared/utils/fighting";
import { rememberTeams } from "./teams";

const CACHE_MS = 60 * 1000;
const UNKNOWN_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 500;
const cache = new Map(); // id -> { at, ttl, promise }

/** Resolves to the match (with .brazilian), or throws PandaScoreError (404 for an unknown id). */
export async function findMatch(id) {
  const live = getMatch(id);
  if (live) return live;
  const archived = getArchivedMatch(id);
  if (archived) return withStreams(archived);
  if (isFightingId(id)) throw new PandaScoreError(404, "fighting match"); // not PandaScore's: the lists and the archive are all there is
  let hit = cache.get(id);
  if (!hit || Date.now() - hit.at >= hit.ttl) {
    hit = { at: Date.now(), ttl: CACHE_MS, promise: pandascore(`/matches/${id}`) };
    cache.set(id, hit);
    if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
  }
  try {
    const match = await hit.promise;
    archiveMatch(match); // an old match is asked of PandaScore once, then answered from the archive
    rememberTeams([match]);
    return { ...withStreams(withCountries(withGame(match))), brazilian: isBrazilianMatch(match) };
  } catch (error) {
    if (error.status === 404) hit.ttl = UNKNOWN_MS; // keep the rejected promise: answer 404 from memory
    else cache.delete(id); // a passing failure (timeout, 5xx) is retried next time
    throw error;
  }
}
