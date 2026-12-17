// UFCalendar's API (UFCALENDAR_API_KEY), only for UFC's start times and the main event's winner. The free plan has
// 100 requests a month: never call it from a route; server/ufc/ufc.js spends them by server/ufc/budget.js.
// Its terms allow showing and keeping the data, not handing it on as data.
const BASE = "https://api.ufcalendar.com/v1";
const TIMEOUT_MS = 20_000;

export const hasUfcalendar = () => !!process.env.UFCALENDAR_API_KEY;

/** GET /events -> { events, left: what their count says is left of the month, or null }. */
export async function ufcalendarEvents(query) {
  const url = `${BASE}/events?${new URLSearchParams({ org: "ufc", include: "headline", limit: "100", ...query })}`;
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${process.env.UFCALENDAR_API_KEY}`, accept: "application/json", "user-agent": "BRjogandoBot/1.0 (+https://brjogando.com.br)" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const header = response.headers.get("x-ratelimit-remaining");
  const left = header == null || header === "" ? null : Number(header);
  if (!response.ok) throw Object.assign(new Error(`UFCalendar HTTP ${response.status}`), { left });
  return { events: (await response.json()).data || [], left };
}
