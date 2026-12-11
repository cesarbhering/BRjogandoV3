// sitemap.xml: the pages worth indexing, each in Portuguese ("/…", the default) and English
// ("/en/…"), with hreflang alternates (the same links the pages carry, composables/useAlternateLinks.js).
//
// Only pages with content belong here; the institutional placeholders are noindex
// (app/composables/useSimplePageSeo.js) and stay out until they're written.
//
// Matches: the pages (/partida/<id>) of Brazilian matches in the live lists (running, upcoming,
// recent), the same rule that makes a match page indexable (pages/partida/[id].vue). Read from
// memory, no PandaScore call. Matches that leave the lists drop out until the archive exists
// ("Match archive" in HANDOFF.md).
import { getList } from "../live/matches";

const PAGES = [
  { path: "/", changefreq: "always", priority: "1.0" },
  { path: "/institutional/privacy", changefreq: "yearly", priority: "0.2" },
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
  const urls = [...PAGES, ...matches].flatMap((page) => {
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
