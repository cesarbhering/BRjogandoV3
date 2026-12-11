// The share image of a match: GET /og/match/<id>.png[?lang=pt-BR]
// Linked from the page's og:image when the URL has ?match=<id> (app/composables/usePageSeo.js).
//
// Drawing one (server/og/render.js) takes about a quarter of a second of CPU during which the server
// does nothing else, chat included. The route is public, so it defends itself:
// - Only matches in the live lists (running, upcoming, recent) are drawn. Any other id gets the
//   home page's image (BRjogando on black): no PandaScore request, no drawing. Someone looping
//   over random ids costs us nothing.
// - One drawing at a time; requests for the same image while it's being drawn share the result.
// - Each visitor may cause RENDERS_PER_MINUTE new drawings a minute; past that they get the last
//   drawn image of that match, or the generic one. Never an error, so previews still show something.
// - Drawn images are kept a minute while the match is live (the score moves), ten minutes otherwise,
//   at most MAX_ENTRIES of them (~180 KB each), and only the newest version of each match.
import { parseId } from "../../../match-posts";
import { getMatch } from "../../../live/matches";
import { requestClientInfo } from "../../../chat/client-info";
import { renderMatchImage } from "../../../og/render";

const LIVE_MS = 60 * 1000;
const OTHER_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 100;
const RENDERS_PER_MINUTE = 6;

const cache = new Map(); // "id:lang" -> { at, ttl, version, promise }
const allowRender = createRateLimit(RENDERS_PER_MINUTE, 60 * 1000);

// Drawings run one after another, never in parallel.
let queue = Promise.resolve();
function oneAtATime(task) {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

let fallback = null;
async function sendFallback(event) {
  fallback ||= Buffer.from(await useStorage("assets:server").getItemRaw("og/home.png")); // same as public/og-home.png
  setHeader(event, "content-type", "image/png");
  setHeader(event, "cache-control", "public, max-age=600");
  return fallback;
}

export default defineEventHandler(async (event) => {
  const file = /^(\d{1,12})\.png$/.exec(getRouterParam(event, "file") || "");
  const id = parseId(file?.[1]);
  if (!id) throw createError({ statusCode: 404, statusMessage: "Not found" });
  const lang = String(getQuery(event).lang || "").startsWith("pt") ? "pt" : "en";

  const match = getMatch(id);
  if (!match) return sendFallback(event);

  const key = `${id}:${lang}`;
  const version = match.modified_at;
  let hit = cache.get(key);
  const fresh = hit && hit.version === version && Date.now() - hit.at < hit.ttl;

  if (!fresh) {
    const ip = requestClientInfo(event, useRuntimeConfig(event).chatClientIpHeader).ip || "unknown";
    if (allowRender(ip)) {
      const ttl = match.status === "running" ? LIVE_MS : OTHER_MS;
      hit = { at: Date.now(), ttl, version, promise: oneAtATime(() => renderMatchImage(match, lang)) };
      cache.delete(key); // re-insert at the end: the Map's order is the eviction order
      cache.set(key, hit);
      if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
    } else if (!hit) {
      return sendFallback(event);
    }
    // Over the limit with an older image: that one is served.
  }

  try {
    const png = await hit.promise;
    setHeader(event, "content-type", "image/png");
    setHeader(event, "cache-control", `public, max-age=${Math.round(hit.ttl / 1000)}`);
    return png;
  } catch (error) {
    cache.delete(key);
    console.warn(`[og] match ${id}: ${error.message}`);
    return sendFallback(event);
  }
});
