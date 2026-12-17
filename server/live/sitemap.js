// The pages worth indexing: sitemap.xml lists them for search engines (server/routes/sitemap.xml.js), each in
// Portuguese and English, and /sitemap.html shows them to people (server/routes/sitemap.html.js).
//
// Only pages with content belong here; the institutional placeholders are noindex
// (app/composables/useSimplePageSeo.js) and stay out until they're written.
//
// Teams: the Brazilian ones with a match in the last months or coming up (/times/<game>/<team>), and the list of each
// featured game that has any (/times/<game>).
// Matches: the pages (/partida/<id>) of Brazilian matches in the live lists (running, upcoming,
// recent), and the newest archived matches worth indexing (a Brazilian side, X posts or lineups:
// isIndexable in server/live/archive.js, the rule the page follows). Read from memory and SQLite,
// no PandaScore call. A sitemap holds 50,000 addresses; ARCHIVE_MAX matches in two languages stay
// well under it.
import { getList } from "./matches";
import { listIndexableArchive } from "./archive";
import { ACTIVE_MS, listBrazilianTeams } from "./teams";
import { FEATURED_GAMES, findGame } from "#shared/utils/games";
import { findGameBySegment } from "#shared/utils/teams";
import { surfEventPath } from "#shared/utils/surf";
import { surfEvents } from "../surf/surf";
import { ufcEventPath } from "#shared/utils/ufc";
import { ufcEvents } from "../ufc/ufc";

const ARCHIVE_MAX = 5000;

const PAGES = [
  { path: "/", changefreq: "always", priority: "1.0" },
  { path: "/jogos", changefreq: "daily", priority: "0.7" },
  ...FEATURED_GAMES.map((game) => ({ path: `/jogos/${game.page}`, changefreq: "hourly", priority: "0.8" })),
  { path: "/ufc", changefreq: "daily", priority: "0.7" },
  { path: "/palpites", changefreq: "daily", priority: "0.6" },
  { path: "/times", changefreq: "daily", priority: "0.7" },
  { path: "/institutional/questions", changefreq: "monthly", priority: "0.6" },
  { path: "/institutional/privacy", changefreq: "yearly", priority: "0.2" },
  { path: "/institutional/terms", changefreq: "yearly", priority: "0.2" },
];

/** "FURIA vs MIBR · Counter-Strike", for people. */
export const matchLabel = (match) =>
  [(match.opponents || []).map((o) => o.opponent?.name).filter(Boolean).join(" vs ") || match.name, match.videogame?.name].filter(Boolean).join(" · ");

/** The address in a language: Portuguese at "/…", English at "/en/…". */
export const inLocale = (path, code) => (code === "en" ? `/en${path === "/" ? "" : path}` : path);

/**
 * The pages, once each (both languages are written from it): { path, kind, label?, changefreq, priority, lastmod? }.
 * kind: page, team-list, team, surf (an event of the WSL tour), ufc (an event with
 * Brazilians), match (live lists) or archived; label: what it is, for
 * people (not in the XML).
 */
export function sitemapEntries() {
  const matches = ["running", "upcoming", "past"].flatMap((occurrence) =>
    getList(occurrence)
      .filter((match) => match.brazilian)
      .map((match) => ({
        path: `/partida/${match.id}`,
        kind: "match",
        label: matchLabel(match),
        changefreq: occurrence === "past" ? "weekly" : "hourly",
        priority: "0.6",
        lastmod: match.modified_at,
      }))
  );
  const listed = new Set(matches.map((m) => m.path));
  const archived = listIndexableArchive(ARCHIVE_MAX)
    .map((match) => ({ path: `/partida/${match.id}`, kind: "archived", changefreq: "yearly", priority: "0.4", lastmod: match.modifiedAt }))
    .filter((match) => !listed.has(match.path));
  const brazilianTeams = listBrazilianTeams(Date.now() - ACTIVE_MS);
  const teams = brazilianTeams.filter((team) => team.path).map((team) => ({ path: team.path, kind: "team", label: `${team.name} · ${team.videogame.name}`, changefreq: "daily", priority: "0.7" }));
  // The same rule as the page (pages/times/[slug].vue): a featured game with teams.
  const lists = [...new Set(brazilianTeams.map((team) => findGame(team.videogame.slug)?.teams).filter(Boolean))].map((segment) => ({
    path: `/times/${segment}`,
    kind: "team-list",
    label: findGameBySegment(segment)?.name,
    changefreq: "daily",
    priority: "0.6",
  }));
  const surf = surfEvents().map((event) => ({ path: surfEventPath(event.key), kind: "surf", label: `${event.name} · ${event.start}`, changefreq: "daily", priority: "0.6" }));
  const ufc = ufcEvents().map((event) => ({ path: ufcEventPath(event.key), kind: "ufc", label: `${event.title} · ${event.date}`, changefreq: "daily", priority: "0.6" }));
  return [...PAGES.map((page) => ({ ...page, kind: "page" })), ...lists, ...teams, ...surf, ...ufc, ...matches, ...archived];
}
