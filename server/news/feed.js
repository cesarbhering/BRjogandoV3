// Reads the newest articles from the sites in server/news/sources.js.
//
// The sites don't allow cross-origin requests, so this runs on the server. It never makes a page
// wait for them: getNews() returns what is in memory right away and refreshes in the background
// when that is older than REFRESH_MS. server/plugins/news.js fills the cache when the server starts.
import { NEWS_SOURCES } from "./sources";

const REFRESH_MS = 20 * 60 * 1000;
const RETRY_MS = 2 * 60 * 1000; // after a failed refresh
const REQUEST_TIMEOUT_MS = 10_000;
const USER_AGENT = "Mozilla/5.0 (compatible; BRjogandoBot/1.0; +https://brjogando.com.br)";

// source id -> { articles, fetchedAt }
const cache = new Map();
let lastAttempt = 0;
let inFlight = null;

// Articles from every source, newest first. Never waits for the network.
export function getNews() {
  const stale = Date.now() - lastAttempt > (cache.size ? REFRESH_MS : RETRY_MS);
  if (stale && !inFlight) refreshNews();
  return collect();
}

// Like getNews(), but waits up to timeoutMs for a refresh that is running (or starts one when
// nothing is cached). For a client whose server render came before the first refresh finished.
export async function waitForNews(timeoutMs = 8000) {
  if (!cache.size && !inFlight) refreshNews();
  if (inFlight) {
    await Promise.race([inFlight, new Promise((resolve) => setTimeout(resolve, timeoutMs))]);
  }
  return collect();
}

export function refreshNews() {
  if (inFlight) return inFlight;
  lastAttempt = Date.now();
  inFlight = Promise.all(
    NEWS_SOURCES.map(async (source) => {
      try {
        const articles = await fetchSource(source);
        // An empty result usually means the site changed; keep what worked before.
        if (articles.length) cache.set(source.id, { articles, fetchedAt: Date.now() });
      } catch (error) {
        console.warn(`[news] ${source.id}: ${error.message}`);
      }
    })
  ).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

function collect() {
  const articles = [...cache.values()].flatMap((entry) => entry.articles);
  articles.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return articles;
}

// ---- One source ----------------------------------------------------------------

async function fetchSource(source) {
  const xml = await fetchText(source.sitemap);
  const entries = parseSitemap(xml)
    .filter((entry) => !source.include || source.include.test(entry.link))
    .map((entry) => ({
      ...entry,
      title: source.titleSuffix && entry.title ? entry.title.replace(source.titleSuffix, "").trim() : entry.title,
      date: toIsoDate(entry.date),
    }))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, source.limit);

  const articles = await Promise.all(
    entries.map(async (entry) => {
      // A news sitemap has the headline and image already; otherwise read them from the page.
      if (!entry.title || !entry.image) {
        try {
          const meta = parseArticlePage(await fetchText(entry.link));
          entry.title ||= meta.title;
          entry.image ||= meta.image;
          entry.date = toIsoDate(meta.date) || entry.date;
        } catch (error) {
          console.warn(`[news] ${source.id}: ${entry.link}: ${error.message}`);
        }
      }
      return entry;
    })
  );

  return articles
    .filter((entry) => entry.title)
    .map((entry) => ({
      id: `${source.id}:${entry.link}`,
      link: entry.link,
      title: entry.title,
      image: entry.image || null,
      date: entry.date || null,
      source: { id: source.id, name: source.name, home: source.home, icon: source.icon },
    }));
}

// Sites write dates with different offsets (+00:00, +01:00): store them in UTC so they sort.
function toIsoDate(value) {
  const time = value ? Date.parse(value) : NaN;
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { "user-agent": USER_AGENT, accept: "text/html,application/xml;q=0.9,*/*;q=0.8" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    redirect: "follow",
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.text();
}

// ---- Parsing -------------------------------------------------------------------
// Both pages are machine-generated and stable, so a few patterns are enough (no HTML parser).

// Every <url> of a sitemap: link, date, and the title and first image when the sitemap has them.
export function parseSitemap(xml) {
  const entries = [];
  for (const [, block] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const link = tagText(block, "loc");
    if (!link) continue;
    entries.push({
      link,
      date: tagText(block, "news:publication_date") || tagText(block, "lastmod"),
      title: tagText(block, "news:title"),
      image: tagText(block, "image:loc"),
    });
  }
  return entries;
}

function tagText(block, tag) {
  const match = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  if (!match) return null;
  return decodeEntities(match[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1")).trim() || null;
}

// Headline, image and date from an article page's Open Graph tags, with the <h1> as a fallback.
export function parseArticlePage(html) {
  const head = html.slice(0, 200_000);
  const h1 = head.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  return {
    title: metaContent(head, "og:title") || (h1 && decodeEntities(h1.replace(/<[^>]+>/g, "")).trim()) || null,
    image: metaContent(head, "og:image"),
    date: metaContent(head, "article:published_time"),
  };
}

function metaContent(html, property) {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const name = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1];
    if (name?.toLowerCase() !== property) continue;
    const content = tag.match(/\bcontent\s*=\s*("([^"]*)"|'([^']*)')/i);
    const value = content && (content[2] ?? content[3]);
    if (value) return decodeEntities(value).trim();
  }
  return null;
}

const NAMED_ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code) => {
    if (code[0] === "#") {
      const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(point) ? String.fromCodePoint(point) : whole;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? whole;
  });
}
