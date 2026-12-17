// Every request to LoL Esports (lolesports.com's own API and live feed) goes through here. Riot doesn't document them:
// the site uses them, and the owner chose to use them too (2026-12-15), knowing they can change or stop without notice.
// Everything that reads them must cope with an answer missing or changed, and the page then simply has no live data.
//
// The key is the one lolesports.com sends from every visitor's browser: public, not ours, and not a secret.
const API = "https://esports-api.lolesports.com/persisted/gw";
const FEED = "https://feed.lolesports.com/livestats/v1";
const SITE_KEY = "0TvQnueqKa5mxJntVWt0w4LpLfEkrV1Ta8rQBb9Z";
const PER_MINUTE = 20; // one live match costs 2 a minute (its details are kept a while), a few at once well under this
const TIMEOUT_MS = 15_000;

let sent = []; // timestamps of the last minute's requests

async function get(url, headers = {}) {
  const now = Date.now();
  sent = sent.filter((at) => now - at < 60_000);
  if (sent.length >= PER_MINUTE) throw new Error("LoL Esports budget used up for now");
  sent.push(now);
  const response = await fetch(url, {
    headers: { "user-agent": "BRjogandoBot/1.0 (+https://brjogando.com.br)", accept: "application/json", ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // The feed answers 204 for a game with nothing yet (not started, or long over).
  if (response.status === 204) return null;
  if (!response.ok) throw new Error(`LoL Esports HTTP ${response.status} for ${new URL(url).pathname}`);
  return response.json();
}

/** The API: "getLive", "getEventDetails"… with its query. */
export const lolesports = (operation, params = {}) => get(`${API}/${operation}?${new URLSearchParams({ hl: "en-US", ...params })}`, { "x-api-key": SITE_KEY });

/** A game's frames from `startingTime` (an ISO time, a multiple of 10 s; without it, the game's first frames): ten seconds of them. */
export const lolFeed = (gameId, startingTime) => get(`${FEED}/window/${gameId}${startingTime ? `?startingTime=${startingTime}` : ""}`);
