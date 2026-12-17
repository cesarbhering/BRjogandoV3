// Every start.gg request goes through here (GraphQL, https://developer.start.gg). They allow 80 a minute and 1,000 objects per
// request; we stay under, and a request over our budget waits its turn. The token is STARTGG_TOKEN (expires after a year); without it fighting games are simply absent.
// Their terms (read 2026-12-13): credit start.gg wherever its data shows, keep it up to date, ask only for what the site
// needs, and no gambling with it.
const URL_API = "https://api.start.gg/gql/alpha";
const PER_MINUTE = 60;
const TIMEOUT_MS = 40_000;

let sent = []; // timestamps of the last minute's requests

export const hasStartggToken = () => !!process.env.STARTGG_TOKEN;

/** Resolves to the query's data; throws on any error, also GraphQL's. */
export async function startgg(query, variables = {}) {
  for (;;) {
    const now = Date.now();
    sent = sent.filter((at) => now - at < 60_000);
    if (sent.length < PER_MINUTE) break;
    await new Promise((resolve) => setTimeout(resolve, 60_000 - (now - sent[0]) + 50));
  }
  sent.push(Date.now());
  const response = await fetch(URL_API, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.STARTGG_TOKEN}`, "content-type": "application/json", "user-agent": "BRjogandoBot/1.0 (+https://brjogando.com.br)" },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.data || body.errors) throw new Error(`start.gg: ${body?.errors?.[0]?.message || body?.message || `HTTP ${response.status}`}`);
  return body.data;
}
