// Every request to Leaguepedia (lol.fandom.com) goes through here: its public MediaWiki API, made for this (the Cargo tables),
// never its pages. No key. They don't publish a limit, and refused us after about seven requests in a row
// (2026-12-13), so: one at a time, well apart, and a pause when they ask for it. Its content is CC BY-SA 3.0: credit it with a link.
const URL_BASE = "https://lol.fandom.com/api.php";
const GAP_MS = 8000;
const PAUSE_MS = 5 * 60 * 1000;
const MAX_WAITING = 20;
const TIMEOUT_MS = 20_000;

let queue = Promise.resolve();
let waiting = 0;
let pausedUntil = 0;

/** Rows of a Cargo query: { tables, fields, where, ... }, as objects. */
export function leaguepedia(query) {
  if (Date.now() < pausedUntil) return Promise.reject(new Error("Leaguepedia asked for a pause"));
  if (waiting >= MAX_WAITING) return Promise.reject(new Error("too many Leaguepedia lookups waiting"));
  waiting++;
  const result = queue.then(() => ask(query));
  queue = result.catch(() => {}).then(() => new Promise((resolve) => setTimeout(resolve, GAP_MS)));
  return result.finally(() => waiting--);
}

async function ask(query) {
  const params = new URLSearchParams({ action: "cargoquery", format: "json", limit: "500", ...query });
  const response = await fetch(`${URL_BASE}?${params}`, {
    headers: { "user-agent": "BRjogandoBot/1.0 (+https://brjogando.com.br)", accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = response.ok ? await response.json() : null;
  if (response.status === 429 || body?.error?.code === "ratelimited") pausedUntil = Date.now() + PAUSE_MS;
  if (!body || body.error) throw new Error(`Leaguepedia: ${body?.error?.code || `HTTP ${response.status}`}`);
  return body.cargoquery.map((row) => row.title);
}
