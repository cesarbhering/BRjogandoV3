// sitemap.xml: the pages worth indexing, each in Portuguese ("/…", the default) and English
// ("/en/…"), with hreflang alternates (the same links the pages carry, composables/useAlternateLinks.js).
//
// Only pages with content belong here; the institutional placeholders are noindex
// (app/composables/useSimplePageSeo.js) and stay out until they're written.
//
// Teams: the Brazilian ones with a match in the last months or coming up (/times/<slug>).
// Matches: the pages (/partida/<id>) of Brazilian matches in the live lists (running, upcoming,
// recent), and the newest archived matches worth indexing (a Brazilian side, X posts or lineups:
// isIndexable in server/live/archive.js, the rule the page follows). Read from memory and SQLite,
// no PandaScore call. A sitemap holds 50,000 addresses; ARCHIVE_MAX matches in two languages stay
// well under it.
import { getList } from "../live/matches";
import { listIndexableArchive } from "../live/archive";
import { ACTIVE_MS, listBrazilianTeams } from "../live/teams";
import { FEATURED_GAMES } from "#shared/utils/games";

const ARCHIVE_MAX = 5000;

const PAGES = [
  { path: "/", changefreq: "always", priority: "1.0" },
  { path: "/jogos", changefreq: "daily", priority: "0.7" },
  ...FEATURED_GAMES.map((game) => ({ path: `/jogos/${game.page}`, changefreq: "hourly", priority: "0.8" })),
  { path: "/palpites", changefreq: "daily", priority: "0.6" },
  { path: "/times", changefreq: "daily", priority: "0.7" },
  { path: "/institutional/privacy", changefreq: "yearly", priority: "0.2" },
  { path: "/institutional/terms", changefreq: "yearly", priority: "0.2" },
];

const inLocale = (path, code) => (code === "en" ? `/en${path === "/" ? "" : path}` : path);

export default defineEventHandler((event) => {
  const origin = (useRuntimeConfig(event).public.siteUrl || getRequestURL(event).origin).replace(/\/$/, "");
  const matches = ["running", "upcoming", "past"].flatMap((occurrence) =>
    getList(occurrence)
      .filter((match) => match.brazilian)
      .map((match) => ({
        path: `/partida/${match.id}`,
        changefreq: occurrence === "past" ? "weekly" : "hourly",
        priority: "0.6",
        lastmod: match.modified_at,
      }))
  );
  const listed = new Set(matches.map((m) => m.path));
  const archived = listIndexableArchive(ARCHIVE_MAX)
    .map((match) => ({ path: `/partida/${match.id}`, changefreq: "yearly", priority: "0.4", lastmod: match.modifiedAt }))
    .filter((match) => !listed.has(match.path));
  matches.push(...archived);
  const teams = listBrazilianTeams(Date.now() - ACTIVE_MS).map((team) => ({ path: `/times/${team.slug}`, changefreq: "daily", priority: "0.7" }));
  const urls = [...PAGES, ...teams, ...matches].flatMap((page) => {
    const alternates = [
      `    <xhtml:link rel="alternate" hreflang="pt-BR" href="${origin}${inLocale(page.path, "pt-BR")}"/>`,
      `    <xhtml:link rel="alternate" hreflang="en" href="${origin}${inLocale(page.path, "en")}"/>`,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${origin}${inLocale(page.path, "pt-BR")}"/>`,
    ].join("\n");
    return ["pt-BR", "en"].map(
      (code) =>
        `  <url>\n    <loc>${origin}${inLocale(page.path, code)}</loc>\n${alternates}\n${page.lastmod ? `    <lastmod>${page.lastmod}</lastmod>\n` : ""}    <changefreq>${page.changefreq}</changefreq>\n    <priority>${page.priority}</priority>\n  </url>`
    );
  }).join("\n");
  setHeader(event, "content-type", "application/xml; charset=utf-8");
  setHeader(event, "cache-control", "public, max-age=3600");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
});
