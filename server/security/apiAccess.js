// Who may call /api (server/middleware/api-guard.js): our pages and the phone app, not a curl, a script, an address
// typed in the browser or another site. No imports from Nitro, so tests/apiAccess.test.mjs runs it alone.
//
// It reads what browsers write by themselves and a page's JavaScript can't change (Sec-Fetch-Site, Origin, Referer):
//   - no other website can use our API from its visitors' browsers;
//   - a program can copy those headers. Nothing sent to a browser can prove it's our page, so this is a fence, not
//     authentication: what mustn't be seen isn't sent (server/live/slim.js), and what's private needs a password.
// No cookie or token on purpose: nothing to disclose, nothing that expires in an open tab, pages stay cacheable.

/** The phone app's pages: iPhone and Android. For the browser inside it, every request is to another site. */
export const APP_ORIGINS = new Set(["capacitor://localhost", "https://localhost"]);

// Docker's HEALTHCHECK and Coolify's health check (DEPLOY_GUIDE.md) ask exactly this, from inside the container and
// with no headers. Refusing it would make every deploy unhealthy.
const HEALTH_CHECK = "/api/matches?occurrence=running";
const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const FORWARDED = ["cf-connecting-ip", "x-forwarded-for", "x-real-ip", "forwarded"];

/**
 * Whether a request's path is the API's. On the safe side: decoded, any case, "/api/" anywhere in it, so "//api/…",
 * "/%61pi/…", "/x/../api/…" and a whole URL as the path count too.
 */
export function isApiPath(url) {
  const raw = String(url || "").split("?")[0];
  let path = raw;
  try {
    path = decodeURIComponent(raw);
  } catch {
    // Broken encoding: judged as it came.
  }
  return [raw, path].some((p) => /^\/+api$|\/api\//i.test(p.replace(/\\/g, "/")));
}

const hostOf = (url) => {
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    return null;
  }
};

/**
 * method, url (path and query), headers (lower-case names), remoteAddress (the socket's), internal (the server calling
 * itself while it renders a page), siteHost (NUXT_PUBLIC_SITE_URL's, for a proxy that changes Host).
 */
export function mayCallApi({ method = "GET", url, headers = {}, remoteAddress, internal = false, siteHost = null }) {
  if (internal) return true;
  if (method === "GET" && url === HEALTH_CHECK && LOOPBACK.has(remoteAddress) && !FORWARDED.some((name) => headers[name])) return true;

  // An address typed or a link followed: the API isn't a page, not even from our own.
  if (headers["sec-fetch-mode"] === "navigate") return false;

  const { origin, referer } = headers;
  if (APP_ORIGINS.has(origin) && !String(url).startsWith("/api/admin")) return true;

  const site = headers["sec-fetch-site"];
  if (site) return site === "same-origin";

  // Without Sec-Fetch-Site: Safari before 16.4, and plain http addresses (the dev server seen from a phone).
  const from = hostOf(origin || referer);
  return !!from && [headers.host, siteHost].some((host) => host && host.toLowerCase() === from);
}
