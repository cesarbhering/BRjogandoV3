// sitemap.xml, for search engines: what server/live/sitemap.js lists, each page in Portuguese ("/…", the default) and
// English ("/en/…"), with hreflang alternates (the same links the pages carry, composables/useAlternateLinks.js).
// People read it at /sitemap.html (server/routes/sitemap.html.js), from the same list.
import { inLocale, sitemapEntries } from "../live/sitemap";

export default defineEventHandler((event) => {
  const origin = (useRuntimeConfig(event).public.siteUrl || getRequestURL(event).origin).replace(/\/$/, "");
  const urls = sitemapEntries().flatMap((page) => {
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
  // The stylesheet only changes how a browser shows it (public/sitemap.css); search engines ignore it.
  return `<?xml version="1.0" encoding="UTF-8"?>\n<?xml-stylesheet type="text/css" href="/sitemap.css"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
});
