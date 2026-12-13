// Every OpenDota request goes through here. Without a key they allow 60 a minute and 3,000 a day (their answers'
// X-Rate-Limit headers, 2026-12-13); we stay under both (one a minute goes
// to the live games, while there are any). Past it the request fails at once: whoever asked tries later.
const BASE = "https://api.opendota.com/api";
const PER_MINUTE = 30;
const PER_DAY = 2500;
const TIMEOUT_MS = 20_000;

let sent = []; // timestamps of the last day's requests

export async function opendota(path) {
  const now = Date.now();
  sent = sent.filter((at) => now - at < 86_400_000);
  if (sent.length >= PER_DAY || sent.filter((at) => now - at < 60_000).length >= PER_MINUTE) throw new Error("OpenDota budget used up for now");
  sent.push(now);
  const response = await fetch(`${BASE}${path}`, {
    headers: { "user-agent": "BRjogandoBot/1.0 (+https://brjogando.com.br)", accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`OpenDota HTTP ${response.status} for ${path.split("?")[0]}`);
  return response.json();
}
