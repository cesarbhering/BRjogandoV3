// Every request to worldsurfleague.com goes through here (owner's decision, 2026-12-15: facts only, read gently).
// WSL has no API, and its terms of use forbid automated copying; the owner chose to read the facts anyway (who surfs
// which heat, scores, results), within these limits, written down in CLAUDE.md:
//   - one request at a time, GAP_MS apart, and at most PER_HOUR an hour; past it the request fails at once;
//   - our bot says who it is (no browser disguise); robots.txt allows it (it blocks only AI crawlers by name);
//   - never around bot protection: if WSL puts one up (a 403, a challenge page), we stop, and the section just empties;
//   - only what the pages show to anyone, never texts, photos or videos, and WSL is credited with a link.
const BASE = "https://www.worldsurfleague.com";
const GAP_MS = 2000;
const PER_HOUR = 300;
const TIMEOUT_MS = 20_000;

let sent = []; // when each request of the last hour started
let queue = Promise.resolve();
let last = 0;

export const wslUrl = (path) => `${BASE}${path}`;

async function get(path) {
  const now = Date.now();
  sent = sent.filter((at) => now - at < 3_600_000);
  if (sent.length >= PER_HOUR) throw new Error("WSL budget used up for now");
  const wait = last + GAP_MS - now;
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  last = Date.now();
  sent.push(last);
  const response = await fetch(wslUrl(path), {
    headers: { "user-agent": "BRjogandoBot/1.0 (+https://brjogando.com.br)", accept: "text/html" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`WSL HTTP ${response.status} for ${path.split("?")[0]}`);
  const html = await response.text();
  // A challenge page instead of WSL's: bot protection. We don't go around it.
  if (/cf-challenge|challenge-platform|captcha-delivery|Just a moment\.\.\./i.test(html.slice(0, 5000))) throw new Error("WSL answered with a bot check: stopping");
  return html;
}

/** A page of worldsurfleague.com, as text. Requests wait their turn, GAP_MS apart. */
export function wsl(path) {
  const request = queue.then(() => get(path));
  queue = request.catch(() => {});
  return request;
}
