// robots.txt. Cloudflare's managed robots.txt (if switched on) puts its own block above this one.
//
// Nothing is disallowed on purpose:
// - Googlebot runs the page's JavaScript, which calls /api/*; blocking the API would leave it an
//   empty page.
// - Social apps (X's bot among them) obey robots.txt when they fetch /og/match/*.png previews.
// - /admin and /chat say noindex in their HTML; a crawler blocked here would never read that.
export default defineEventHandler((event) => {
  const origin = (useRuntimeConfig(event).public.siteUrl || getRequestURL(event).origin).replace(/\/$/, "");
  setHeader(event, "content-type", "text/plain; charset=utf-8");
  setHeader(event, "cache-control", "public, max-age=3600");
  return `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;
});
