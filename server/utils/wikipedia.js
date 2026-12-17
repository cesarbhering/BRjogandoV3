// Every request to Wikipedia goes through here: its official MediaWiki API (never the HTML pages), for UFC
// (server/ufc/). Its text is CC BY-SA 4.0: wherever it shows, credit it with a link to the page and to the licence.
// One request at a time, GAP_MS apart, at most PER_HOUR an hour (several pages fit in one), saying who we are,
// and maxlag so we step back when their servers are busy.
const BASE = "https://en.wikipedia.org/w/api.php";
const GAP_MS = 2000;
const PER_HOUR = 80;
const TIMEOUT_MS = 30_000;
const CONTINUES = 4;

let sent = [];
let queue = Promise.resolve();
let last = 0;

async function get(params) {
  const now = Date.now();
  sent = sent.filter((at) => now - at < 3_600_000);
  if (sent.length >= PER_HOUR) throw new Error("Wikipedia budget used up for now");
  const wait = last + GAP_MS - now;
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  last = Date.now();
  sent.push(last);
  const url = new URL(BASE);
  url.search = new URLSearchParams({ format: "json", formatversion: "2", maxlag: "5", ...params });
  const response = await fetch(url, { headers: { "user-agent": "BRjogandoBot/1.0 (+https://brjogando.com.br)", accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Wikipedia HTTP ${response.status}`);
  const body = await response.json();
  if (body.error) throw new Error(`Wikipedia: ${body.error.code}`);
  return body;
}

/**
 * Pages' wikitext, up to 50 in a request. Give titles or page ids; redirects are followed.
 * -> { pages: [{ id, title, text }], resolve(title) -> the title it led to }
 */
export async function wikipediaPages({ titles, ids }) {
  const which = titles ? { titles: titles.slice(0, 50).join("|") } : { pageids: ids.slice(0, 50).join("|") };
  const pages = new Map();
  const to = new Map();
  let more = {};
  for (let i = 0; i < CONTINUES; i++) {
    const request = queue.then(() => get({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", ...which, ...more }));
    queue = request.catch(() => {});
    const body = await request;
    for (const move of [...(body.query?.normalized || []), ...(body.query?.redirects || [])]) to.set(move.from, move.to);
    for (const page of body.query?.pages || []) {
      const text = page.revisions?.[0]?.slots?.main?.content;
      if (page.pageid && text) pages.set(page.pageid, { id: page.pageid, title: page.title, text });
    }
    if (!body.continue) break;
    more = body.continue;
  }
  return {
    pages: [...pages.values()],
    resolve(title) {
      let at = title;
      for (let i = 0; i < 4 && to.has(at); i++) at = to.get(at);
      return at;
    },
  };
}
