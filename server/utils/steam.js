// Every request to Valve's Steam Web API (api.steampowered.com) goes through here. The key is STEAM_API_KEY; without it
// nothing is asked and the callers do without. Valve allows 100,000 calls a day; we stay far below (one a minute goes to
// the Dota games being played, while there are any). Past our budget the request fails at once: whoever asked tries later.
const BASE = "https://api.steampowered.com";
const PER_MINUTE = 10;
const PER_DAY = 5000;
const TIMEOUT_MS = 20_000;

let sent = []; // timestamps of the last day's requests

export const hasSteamKey = () => !!process.env.STEAM_API_KEY;

/** path: "/IDOTA2Match_570/GetLiveLeagueGames/v1/"; params: the query, without the key. */
export async function steam(path, params = {}) {
  if (!hasSteamKey()) throw new Error("STEAM_API_KEY is not set");
  const now = Date.now();
  sent = sent.filter((at) => now - at < 86_400_000);
  if (sent.length >= PER_DAY || sent.filter((at) => now - at < 60_000).length >= PER_MINUTE) throw new Error("Steam budget used up for now");
  sent.push(now);
  const query = new URLSearchParams({ ...params, key: process.env.STEAM_API_KEY });
  const response = await fetch(`${BASE}${path}?${query}`, {
    headers: { "user-agent": "BRjogandoBot/1.0 (+https://brjogando.com.br)", accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // Never the URL: it holds the key.
  if (!response.ok) throw new Error(`Steam HTTP ${response.status} for ${path}`);
  return response.json();
}
