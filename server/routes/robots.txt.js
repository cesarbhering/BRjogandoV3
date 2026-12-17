// robots.txt. Cloudflare's managed robots.txt (if switched on) puts its own block above this one.
//
// Nothing is disallowed on purpose:
// - Googlebot runs the page's JavaScript, which calls /api/*, so robots.txt doesn't block it. The pages don't
//   depend on it: their content is in the server's HTML, and stays when /api answers 403
//   (server/middleware/api-guard.js).
// - Social apps (X's bot among them) obey robots.txt when they fetch /og/match/*.png previews.
// - /admin and /chat say noindex in their HTML; a crawler blocked here would never read that.
export default defineEventHandler((event) => {
  const origin = (useRuntimeConfig(event).public.siteUrl || getRequestURL(event).origin).replace(/\/$/, "");
  setHeader(event, "content-type", "text/plain; charset=utf-8");
  setHeader(event, "cache-control", "public, max-age=3600");
  return `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;
});
