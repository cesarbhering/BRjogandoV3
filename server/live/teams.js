// Teams, for their pages (/times/<game>/<team>, app/pages/times/): who they are, their squad and latest results.
// The address is worked out from the game and the name (shared/utils/teams.js); team_slugs keeps every address a
// team has had (old names, and PandaScore's slugs of the older /times/<slug>), so old links still find it.
//
// A team is known once it's seen in a match (the live lists, the archive, an old match somebody opened), and
// only known teams have a page: an invented address is a 404 that never reaches PandaScore. PandaScore has
// one team per organisation and game, so FURIA's Counter-Strike and Valorant teams are two pages.
//
// The first time a page is asked for, its squad and last RESULTS finished matches are read (two requests) and
// kept in SQLite; after FRESH_MS they're read again in the background while the page answers with what it has.
// The matches go to the archive, so opening one costs nothing more. What is live, coming up, or ended since
// then comes from the live lists. Crawlers can ask for hundreds of pages at once: past LOADS_PER_HOUR a page
// answers with what is known, and is filled in later.
import { openChatDb } from "../chat/db";
import { archiveMatch, eachArchivedMatch, getArchivedMatch } from "./archive";
import { brazilianTeamIds, isBrazilianTeam } from "./brazil";
import { CS_VIDEOGAME_ID, withValveSquad } from "./csSquads";
import { withGame } from "./game";
import { readJson, writeJson } from "./store";
import { teamGameSegment, teamNameSlug, teamPath, teamPathKey } from "#shared/utils/teams";

const RESULTS = 20;
const FRESH_MS = 12 * 60 * 60 * 1000;
const RETRY_MS = 10 * 60 * 1000;
const LOADS_PER_HOUR = 100; // two PandaScore requests each, of the 900 we allow ourselves
const WAIT_MS = 5000; // a first visit waits this long for PandaScore, then shows what is known
export const ACTIVE_MS = 120 * 24 * 60 * 60 * 1000; // a team that played this recently is listed on /times and in the sitemap
const SEED_FILE = "teams-seeded.json";

const db = () => openChatDb(useRuntimeConfig().chatDbPath);
const timeOf = (match) => Date.parse(match.begin_at || match.scheduled_at || 0) || 0;

// ---- Which teams exist ------------------------------------------------------------------------

// The key of a team's address now: by name, or PandaScore's slug for a name that gives none (Chinese letters, say).
const pathKeyOf = (team, videogameSlug) => teamPathKey(teamGameSegment(videogameSlug), teamNameSlug(team.name) || team.slug);

// Teams known before the addresses by name (2026-12-15) get theirs once per start, the newest last, so when two teams
// of a game have the same name the address is the one that played last, as for new ones.
let pathKeysAdded = false;
function addPathKeys() {
  if (pathKeysAdded) return;
  pathKeysAdded = true;
  const save = db().prepare("INSERT INTO team_slugs (slug, team_id) VALUES (?, ?) ON CONFLICT (slug) DO UPDATE SET team_id = excluded.team_id WHERE team_id <> excluded.team_id");
  db().exec("BEGIN");
  try {
    for (const row of db().prepare("SELECT team_id, slug, name, videogame FROM teams ORDER BY last_match_at").all()) save.run(pathKeyOf(row, row.videogame), row.team_id);
    db().exec("COMMIT");
  } catch (error) {
    db().exec("ROLLBACK");
    pathKeysAdded = false;
    console.warn(`[teams] addresses by name: ${error.message}`);
  }
}

const remembered = new Map(); // team id -> what was last written, to skip the unchanged (nearly all)

/** Notes the teams of these matches. Never throws: it must not break the live job. */
export function rememberTeams(matches) {
  try {
    const rows = new Map();
    for (const plain of matches) {
      const match = withGame(plain);
      for (const { type, opponent } of match.opponents || []) {
        if (type === "Player" || !opponent?.id || !opponent.slug) continue;
        const at = Math.max(timeOf(match), rows.get(opponent.id)?.at || 0);
        rows.set(opponent.id, { opponent, game: match.videogame, at });
      }
    }
    const changed = [...rows.values()].filter(({ opponent, at }) => remembered.get(opponent.id) !== `${opponent.modified_at}@${at}`);
    if (!changed.length) return;
    const saveTeam = db().prepare(
      `INSERT INTO teams (team_id, slug, name, acronym, image, country, videogame_id, videogame, videogame_name, last_match_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (team_id) DO UPDATE SET
         slug = excluded.slug, name = excluded.name, acronym = excluded.acronym, image = excluded.image, country = excluded.country,
         videogame_id = excluded.videogame_id, videogame = excluded.videogame, videogame_name = excluded.videogame_name,
         last_match_at = MAX(last_match_at, excluded.last_match_at)
       WHERE excluded.last_match_at >= last_match_at`
    );
    // An address belongs to whoever uses it now, even if another team had it before.
    const saveSlug = db().prepare("INSERT INTO team_slugs (slug, team_id) VALUES (?, ?) ON CONFLICT (slug) DO UPDATE SET team_id = excluded.team_id WHERE team_id <> excluded.team_id");
    db().exec("BEGIN");
    try {
      for (const { opponent: o, game, at } of changed) {
        saveTeam.run(o.id, o.slug, o.name, o.acronym || null, o.image_url || null, o.location || null, game?.id || null, game?.slug || null, game?.name || null, at);
        saveSlug.run(o.slug, o.id);
        saveSlug.run(pathKeyOf(o, game?.slug), o.id);
      }
      db().exec("COMMIT");
    } catch (error) {
      db().exec("ROLLBACK");
      throw error;
    }
    for (const { opponent, at } of changed) remembered.set(opponent.id, `${opponent.modified_at}@${at}`);
  } catch (error) {
    console.warn(`[teams] could not save teams: ${error.message}`);
  }
}

/** The teams of the matches archived before this table existed. Only does something the first time. */
export function fillTeamsFromArchive() {
  try {
    if (db().prepare("SELECT 1 FROM teams WHERE last_match_at > 0 LIMIT 1").get()) return;
    rememberTeams([...eachArchivedMatch()]);
  } catch (error) {
    console.warn(`[teams] could not read the archive: ${error.message}`);
  }
}

/**
 * Once per installation: the Brazilian teams that played in the last months, so /times is complete from the
 * first day (the live lists only show who plays now). About 50 requests, one after the other. Only the teams
 * are kept; the matches don't go to the archive, or hundreds of thin pages would reach the sitemap at once.
 */
export async function seedBrazilianTeams() {
  const ids = brazilianTeamIds();
  if (!ids.length || readJson(SEED_FILE)) return;
  const range = [Date.now() - ACTIVE_MS, Date.now()].map((at) => new Date(at).toISOString()).join(",");
  try {
    for (let i = 0; i < ids.length; i += 100) {
      const batch = ids.slice(i, i + 100).join(",");
      for (let page = 1; page <= 15; page++) {
        const matches = await pandascore(`/matches/past?filter[opponent_id]=${batch}&range[begin_at]=${range}&sort=-begin_at&per_page=100&page=${page}`);
        rememberTeams(matches);
        if (matches.length < 100) break;
      }
    }
    writeJson(SEED_FILE, { at: Date.now() });
    console.info(`[teams] ${listBrazilianTeams(Date.now() - ACTIVE_MS).length} Brazilian teams played lately`);
  } catch (error) {
    console.warn(`[teams] could not look up the Brazilian teams: ${error.message}`); // tried again at the next start
  }
}

const toTeam = (row) =>
  row && {
    id: row.team_id,
    slug: row.slug,
    path: teamPath(row, row.videogame), // its page now (before the language prefix)
    name: row.name,
    acronym: row.acronym,
    image_url: row.image,
    location: row.country,
    brazilian: isBrazilianTeam(row.team_id),
    videogame: { id: row.videogame_id, slug: row.videogame, name: row.videogame_name },
    lastMatchAt: row.last_match_at,
    players: row.players ? JSON.parse(row.players) : null,
    resultIds: row.result_ids ? JSON.parse(row.result_ids) : [],
    loadedAt: row.loaded_at,
  };
const readTeam = (id) => toTeam(db().prepare("SELECT * FROM teams WHERE team_id = ?").get(id));

/** The Brazilian teams that played, or will, since `since` (ms): the list of teams and the sitemap. */
export function listBrazilianTeams(since) {
  return db()
    .prepare("SELECT * FROM teams WHERE last_match_at >= ? ORDER BY last_match_at DESC")
    .all(since)
    .filter((row) => isBrazilianTeam(row.team_id))
    .map(toTeam);
}

// ---- Squad and results --------------------------------------------------------------------------

const loading = new Map(); // team id -> promise
const failedAt = new Map(); // team id -> ms, so a failing one isn't asked again at every visit
let loads = []; // when each load of the last hour started

async function load(id, videogameId) {
  const [fromPandascore, results] = await Promise.all([
    pandascore(`/teams/${id}`),
    pandascore(`/teams/${id}/matches?filter[status]=finished&sort=-begin_at&per_page=${RESULTS}`),
  ]);
  const team = videogameId === CS_VIDEOGAME_ID ? await withValveSquad(fromPandascore) : fromPandascore;
  results.forEach(archiveMatch);
  rememberTeams(results); // the opponents have pages too
  const players = (team.players || [])
    .filter((p) => p.active !== false)
    .map((p) => ({
      id: p.id,
      name: p.name,
      first_name: p.first_name?.trim() || null,
      last_name: p.last_name?.trim() || null,
      nationality: p.nationality || null,
      role: p.role || null,
      image_url: p.image_url || null,
    }));
  db()
    .prepare("UPDATE teams SET players = ?, result_ids = ?, loaded_at = ? WHERE team_id = ?")
    .run(JSON.stringify(players), JSON.stringify(results.map((m) => m.id)), Date.now(), id);
}

function startLoading({ id, videogame }) {
  if (loading.has(id)) return loading.get(id);
  const now = Date.now();
  loads = loads.filter((at) => now - at < 3_600_000);
  if (loads.length >= LOADS_PER_HOUR || now - (failedAt.get(id) || 0) < RETRY_MS) return null;
  loads.push(now);
  const promise = load(id, videogame.id)
    .then(() => failedAt.delete(id))
    .catch((error) => {
      failedAt.set(id, Date.now());
      console.warn(`[teams] ${id}: ${error.message}`);
    })
    .finally(() => loading.delete(id));
  loading.set(id, promise);
  return promise;
}

/**
 * A team by any address it has had, with its squad and results when known. Null when there is no such team.
 * slug: PandaScore's (the older /times/<slug>) or a teamPathKey ("cs2/furia").
 */
export async function findTeam(slug) {
  addPathKeys();
  const id = db().prepare("SELECT team_id FROM team_slugs WHERE slug = ?").get(slug)?.team_id;
  const team = id && readTeam(id);
  if (!team) return null;
  if (Date.now() - team.loadedAt < FRESH_MS) return team;
  const work = startLoading(team);
  if (team.loadedAt || !work) return team; // old news is fine while the new is read
  await Promise.race([work, new Promise((resolve) => setTimeout(resolve, WAIT_MS))]);
  return readTeam(id);
}

const endOf = (match) => Date.parse(match.end_at || match.begin_at || match.scheduled_at || 0) || 0;
export const playsIn = (team) => (match) => (match.opponents || []).some(({ type, opponent }) => type !== "Player" && opponent?.id === team.id);

/** The team's latest finished matches, newest first. recent: the ones the live lists saw ending. */
export function resultsOf(team, recent) {
  const results = new Map(recent.filter(playsIn(team)).filter((m) => m.status === "finished").map((m) => [m.id, m]));
  for (const id of team.resultIds) {
    const match = results.has(id) ? null : getArchivedMatch(id);
    if (match?.status === "finished") results.set(id, match);
  }
  return [...results.values()].sort((a, b) => endOf(b) - endOf(a)).slice(0, RESULTS);
}
