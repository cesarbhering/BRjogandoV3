// The match archive: every match that ended (finished or canceled), saved as PandaScore last sent it,
// with the lineups it was played with when we had them. A match's page (/partida/<id>) keeps working
// after the match leaves the live lists, from here, without a PandaScore request.
//
// Written by the live job whenever it sees a match end (server/live/matches.js) and by lookups that
// had to ask PandaScore for an old match (server/live/lookup.js). Kept in the chat's SQLite file
// (table match_snapshots), so the backups cover it. Deflated JSON: about 1 KB per match.
//
// Everything is archived; only matches with substance are indexed (indexable below).
import { deflateSync, inflateSync } from "node:zlib";
import { openChatDb } from "../chat/db";
import { isBrazilianMatch } from "./brazil";
import { withGame } from "./game";
import { withCountries } from "./countries";
import { peekRosters } from "./rosters";

const ENDED = new Set(["finished", "canceled"]);
const db = () => openChatDb(useRuntimeConfig().chatDbPath);

const hasBothOpponents = (match) => (match.opponents || []).filter((o) => o?.opponent?.id).length === 2;
const timeOf = (match) => Date.parse(match.begin_at || match.scheduled_at || 0) || null;

/**
 * Saves a match that ended. Rewrites an archived one only when PandaScore changed it since, or when
 * its lineups turned up. Never throws: the archive must not break the live job.
 */
export function archiveMatch(match) {
  if (!match?.id || !ENDED.has(match.status) || !hasBothOpponents(match)) return;
  try {
    const lineups = peekRosters(match);
    const row = db()
      .prepare("SELECT modified_at, has_lineups FROM match_snapshots WHERE match_id = ?")
      .get(match.id);
    if (row && row.modified_at === match.modified_at && (row.has_lineups || !lineups)) return;
    // Lineups saved earlier stay when there are no new ones (the roster cache forgets after a while).
    const kept = !lineups && row?.has_lineups ? readSnapshot(match.id)?.lineups : null;
    const finalLineups = lineups || kept || null;
    const { brazilian, ...plain } = match; // the flag is worked out again when read
    db()
      .prepare(
        `INSERT INTO match_snapshots (match_id, status, begin_at, videogame, brazilian, has_lineups, modified_at, data, saved_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (match_id) DO UPDATE SET
           status = excluded.status, begin_at = excluded.begin_at, videogame = excluded.videogame,
           brazilian = excluded.brazilian, has_lineups = excluded.has_lineups,
           modified_at = excluded.modified_at, data = excluded.data, saved_at = excluded.saved_at`
      )
      .run(
        match.id,
        match.status,
        timeOf(match),
        match.videogame?.slug || null,
        isBrazilianMatch(match) || brazilian ? 1 : 0,
        finalLineups ? 1 : 0,
        match.modified_at || null,
        deflateSync(JSON.stringify({ match: plain, lineups: finalLineups })),
        Date.now()
      );
  } catch (error) {
    console.warn(`[archive] could not save match ${match.id}: ${error.message}`);
  }
}

function readSnapshot(id) {
  const row = db().prepare("SELECT data, brazilian FROM match_snapshots WHERE match_id = ?").get(id);
  if (!row) return null;
  const { match, lineups } = JSON.parse(inflateSync(row.data).toString("utf8"));
  return { match, lineups, brazilian: !!row.brazilian };
}

/** An archived match, shaped like the live lists' (with .brazilian and, when saved, .lineups), or null. */
export function getArchivedMatch(id) {
  try {
    const snapshot = readSnapshot(id);
    if (!snapshot) return null;
    const { match, lineups, brazilian } = snapshot;
    return { ...withCountries(withGame(match)), brazilian: brazilian || isBrazilianMatch(match), ...(lineups ? { lineups } : {}) };
  } catch (error) {
    console.warn(`[archive] could not read match ${id}: ${error.message}`);
    return null;
  }
}

/**
 * Whether a match's page is worth indexing: it has a Brazilian side, X posts, or its lineups.
 * Anything else is a thin, auto-generated page, and hundreds of those would weigh on the whole site.
 */
export function isIndexable({ brazilian, lineups, postCount }) {
  return !!brazilian || postCount > 0 || !!lineups?.some((team) => team?.players?.length);
}

/** The newest indexable archived matches, for the sitemap: [{ id, modifiedAt }]. */
export function listIndexableArchive(limit) {
  try {
    return db()
      .prepare(
        `SELECT match_id AS id, modified_at AS modifiedAt FROM match_snapshots s
         WHERE brazilian = 1 OR has_lineups = 1 OR EXISTS (SELECT 1 FROM match_posts p WHERE p.match_id = s.match_id)
         ORDER BY begin_at DESC LIMIT ?`
      )
      .all(limit);
  } catch (error) {
    console.warn(`[archive] could not list matches: ${error.message}`);
    return [];
  }
}

/** The newest finished matches of one game (PandaScore slug), newest first, shaped like getArchivedMatch. */
export function listArchivedByGame(videogame, limit) {
  try {
    return db()
      .prepare(
        `SELECT data, brazilian FROM match_snapshots
         WHERE videogame = ? AND status = 'finished' ORDER BY begin_at DESC LIMIT ?`
      )
      .all(videogame, limit)
      .map((row) => {
        const { match } = JSON.parse(inflateSync(row.data).toString("utf8"));
        return { ...withCountries(withGame(match)), brazilian: !!row.brazilian || isBrazilianMatch(match) };
      });
  } catch (error) {
    console.warn(`[archive] could not list ${videogame}: ${error.message}`);
    return [];
  }
}

/** Every archived match, one at a time (to fill the teams table the first time, server/live/teams.js). */
export function* eachArchivedMatch() {
  for (const { data } of db().prepare("SELECT data FROM match_snapshots ORDER BY begin_at").iterate())
    yield JSON.parse(inflateSync(data).toString("utf8")).match;
}
