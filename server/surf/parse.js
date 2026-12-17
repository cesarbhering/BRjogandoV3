// Reads worldsurfleague.com's pages (fetched by server/utils/wsl.js) into plain facts: events, their dates and status,
// heats, who surfed them, from which country, the scores and who went through. Plain functions on the HTML, tested in
// tests/surf.test.mjs. WSL has no API; this follows the markup of their pages as of 2026-12-15, so a redesign breaks
// it: the job (server/surf/surf.js) warns when an event's page gives no heats. Facts only: never texts, photos or video.

import { surfRoundName } from "../../shared/utils/surf.js";

const ENTITIES = { "&amp;": "&", "&quot;": '"', "&#039;": "'", "&apos;": "'", "&lt;": "<", "&gt;": ">", "&nbsp;": " ", "&ndash;": "–", "&mdash;": "—" };
const decode = (text) => String(text || "").replace(/&(amp|quot|#039|apos|lt|gt|nbsp|ndash|mdash);/g, (e) => ENTITIES[e]);
const text = (html) => decode(String(html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const day = (year, month, date) => `${year}-${String(month).padStart(2, "0")}-${String(date).padStart(2, "0")}`;

/**
 * "Apr 24 - May 4" or "Dec 8 - 20" (a year's schedule), or "Dec 8 - 20, 2026" (an event page) -> { start, end } as
 * "YYYY-MM-DD", the end in the next year when it comes before the start. Null when it can't be read.
 */
export function parseDateRange(range, year) {
  const m = /^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})\s*[-–]\s*(?:([A-Za-z]{3})[a-z]*\.?\s+)?(\d{1,2})(?:,\s*(\d{4}))?$/.exec(String(range || "").trim());
  if (!m) return null;
  const y = Number(m[5] || year);
  const [m1, m2] = [MONTHS[m[1].toLowerCase()], MONTHS[(m[3] || m[1]).toLowerCase()]];
  if (!m1 || !m2 || !y) return null;
  const start = day(y, m1, Number(m[2]));
  let end = day(y, m2, Number(m[4]));
  if (end < start) end = day(y + 1, m2, Number(m[4]));
  return { start, end };
}

/** An event's address on WSL ("/events/2026/ct/446/lexus-pipe-masters/main") -> { path, year, id, slug }. */
export function parseEventUrl(url) {
  const m = /\/events\/(\d{4})\/ct\/(\d+)\/([a-z0-9-]+)/.exec(String(url || ""));
  return m ? { path: `/events/${m[1]}/ct/${m[2]}/${m[3]}`, year: Number(m[1]), id: Number(m[2]), slug: m[3] } : null;
}

/** "Lexus Pipe Masters" -> "lexus-pipe-masters": our part of an event's address (with its season, surfEventKey). */
export const nameSlug = (name) =>
  String(name || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/**
 * A year's schedule (/events?all=1&year=<year>): the Championship Tour's events, in order.
 * [{ slug, year, path, name, start, end, location, stop, status }]. path: the event's page on WSL, null while it
 * has none (events months away); slug: from the name, so the address doesn't change when the page appears.
 */
export function parseSchedule(html, year) {
  const events = [];
  for (const row of String(html).split(/<tr\s+class="event-\d+[^"]*">/).slice(1)) {
    const body = row.slice(0, row.indexOf("</tr>"));
    if (!/event-tour-details__tour-name">\s*Championship Tour\s*</.test(body)) continue;
    // A link to the event's page, or only its name (a span) while it has none.
    const named = /<(a|span)\s+class="event-schedule-details__event-name"([^>]*)>([\s\S]*?)<\/\1>/.exec(body);
    const url = named && parseEventUrl(/href="([^"]+)"/.exec(named[2])?.[1]);
    const dates = parseDateRange(text(/class="event-date-range[^"]*">([\s\S]*?)<\/td>/.exec(body)?.[1]), year);
    const name = named && text(named[3].replace(/<span\s+class="event-schedule-details__sponsor">[\s\S]*$/, ""));
    if (!name || !dates) continue;
    events.push({
      slug: nameSlug(name),
      year: url?.year || year,
      path: url?.path || null,
      name,
      ...dates,
      location: text(/event-schedule-details__location">([\s\S]*?)<\/span>/.exec(body)?.[1]) || null,
      stop: Number(/event-tour-details__secondary">\s*Event\s+(\d+)/.exec(body)?.[1]) || null,
      status: /event-status--([a-z-]+)/.exec(body)?.[1] || null,
    });
  }
  return events;
}

/**
 * An event's page (…/main or …/results): its dates, place, the day's call and its divisions (men's, women's).
 * { name, start, end, location, stop, call: { status, next }, divisions: [{ id, name, status }] }. call.status as WSL
 * writes it ("On", "Off", "Standby", "Completed"…); next: the next call, an ISO time, or null.
 */
export function parseEventPage(html, year) {
  const page = String(html);
  const dates = parseDateRange(text(/event-information__meta-item--date-range">([\s\S]*?)<\/span>/.exec(page)?.[1]), year);
  const status = text(/class="status-module__status"[^>]*>([\s\S]*?)<\/span>/.exec(page)?.[1]) || null;
  const message = /class="status-module__status-message">([\s\S]*?)<\/(?:span>\s*<\/div|div)>/.exec(page)?.[1] || "";
  const divisions = [];
  for (const m of page.matchAll(/<a\s+href="[^"]*\/results\?statEventId=(\d+)"[^>]*title="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    if (divisions.some((d) => d.id === Number(m[1]))) continue;
    divisions.push({ id: Number(m[1]), name: decode(m[2]), status: text(/round-status">([\s\S]*?)<\/span>/.exec(m[3])?.[1]) || null });
  }
  return {
    name: text(/<h1\s+class="event-information__title">([\s\S]*?)<\/h1>/.exec(page)?.[1]) || null,
    ...(dates || {}),
    location: text(/secondary-meta-item--location">([\s\S]*?)<\/span>/.exec(page)?.[1]) || null,
    stop: Number(/meta-item--stop-number">\s*Event\s+(\d+)/.exec(page)?.[1]) || null,
    call: { status, next: /next call/i.test(text(message)) ? /data-timestamp="([^"]+)"/.exec(message)?.[1] || null : null },
    divisions,
  };
}

const number = (value) => {
  const n = Number(String(value ?? "").trim());
  return value != null && String(value).trim() !== "" && Number.isFinite(n) ? n : null;
};

/**
 * Full names by athlete id, from the data each heat carries for WSL's analytics ("athlete_ids":"3994,688",
 * "athlete_names":"Yago Dora,Miguel Pupo", in either order, quotes plain or escaped): some heats show only "M. Pupo".
 */
function namesById(page) {
  const names = new Map();
  const q = '(?:&quot;|")';
  const pair = (ids, list) => {
    const [a, b] = [ids.split(","), decode(list).split(",")];
    if (a.length === b.length) a.forEach((id, i) => names.set(Number(id), b[i].trim()));
  };
  for (const m of page.matchAll(new RegExp(`athlete_ids${q}:${q}([\\d,]+)${q},${q}athlete_names${q}:${q}([^"&]*)`, "g"))) pair(m[1], m[2]);
  for (const m of page.matchAll(new RegExp(`names${q}:${q}([^"&]*)${q},${q}athlete-ids${q}:${q}([\\d,]+)`, "g"))) pair(m[2], m[1]);
  return names;
}

/** One surfer of a heat, from their block (the text after `hot-heat-athlete hot-heat-athlete--`). */
function parseSurfer(block, names) {
  const classes = block.slice(0, block.indexOf('"'));
  const id = Number(/data-athlete-id="(\d+)"/.exec(block)?.[1]) || null;
  const counted = text(/hot-heat-athlete__counted-waves">([\s\S]*?)<\/div>/.exec(block)?.[1]);
  return {
    id,
    name: text(/hot-heat-athlete__name--full">([\s\S]*?)<\/div>/.exec(block)?.[1]) || names.get(id) || text(/hot-heat-athlete__name--short">([\s\S]*?)<\/div>/.exec(block)?.[1]) || null,
    country: decode(/athlete-country-flag[^>]*title="([^"]*)"/.exec(block)?.[1] || "") || null,
    // "Event seed #23", "Round 2, Heat 8 winner": a place in the draw nobody has yet.
    placeholder: !id,
    score: number(text(/hot-heat-athlete__score">([\s\S]*?)<\/div>/.exec(block)?.[1])),
    waves: counted ? counted.split("+").map(number).filter((n) => n != null) : [],
    place: Number(/athlete-place-(\d+)/.exec(classes)?.[1]) || null,
    // "--winner": the final's (older pages); "--advance-winner": a heat's.
    result: /--(advance-)?winner\b/.test(classes) ? "won" : /--advance\b/.test(classes) ? "advanced" : /--eliminated/.test(classes) ? "out" : null,
  };
}

/**
 * A heat's own header: "R2 Heat 4", "QF Heat 1", "SF Heat 2", "Final" (bracket pages) or "Heat 3" (a round's page, whose
 * round comes from elsewhere) -> { round, number }, round null when the header doesn't say.
 */
export function parseHeatName(label) {
  const name = String(label || "").trim();
  let m;
  if ((m = /^R(\d+)\s+Heat\s+(\d+)$/i.exec(name))) return { round: `Round ${m[1]}`, number: Number(m[2]) };
  if ((m = /^QF\s+Heat\s+(\d+)$/i.exec(name))) return { round: "Quarterfinals", number: Number(m[1]) };
  if ((m = /^SF\s+Heat\s+(\d+)$/i.exec(name))) return { round: "Semifinals", number: Number(m[1]) };
  if (/^Final$/i.test(name)) return { round: "Final", number: 1 };
  if ((m = /^Heat\s+(\d+)$/i.exec(name))) return { round: null, number: Number(m[1]) };
  return null;
}

/**
 * A division's results page (…/results?statEventId=<id>[&roundId=<id>]): its rounds, and the heats of the round shown.
 * { rounds: [{ id, name, status }], heats: [{ id, round, number, state, surfers }] }. state: "over", "live", "upcoming"…
 */
export function parseDivisionPage(html) {
  const page = String(html);
  const rounds = [];
  for (const m of page.matchAll(/<a\s[^>]*href="[^"]*results\?roundId=(\d+)(?:&(?:amp;)?statEventId=\d+)?"[^>]*>([\s\S]*?)<\/a>/g)) {
    if (rounds.some((r) => r.id === Number(m[1]))) continue;
    // "Round 2 8 Heats In Progress" -> name "Round 2", status "In Progress"
    const label = /^(.*?)\s+\d+\s+Heats?\s*(.*)$/.exec(text(m[2]));
    if (label) rounds.push({ id: Number(m[1]), name: label[1], status: label[2] || null });
  }
  const heats = [];
  const names = namesById(page);
  const parts = page.split(/<div\s+class="hot-heat hot-heat--heat-id-(\d+) [^"]*heat-status-([a-z-]+)[^"]*"/);
  for (let i = 1; i < parts.length; i += 3) {
    const [id, state, block] = [Number(parts[i]), parts[i + 1], parts[i + 2]];
    // The heat's header says which it is; heats not surfed yet in a bracket have nothing else. Otherwise (and for the
    // round of a plain "Heat 3"), the data the page writes for its analytics, with quotes plain or escaped.
    const own = parseHeatName(/class="heat-name">([^<]*)</.exec(block)?.[1]);
    const q = '(?:&quot;|")';
    const meta = new RegExp(`round_names${q}:${q}([^"&]*)${q}[\\s\\S]*?heat_numbers${q}:${q}(\\d+)`).exec(block);
    const round = own?.round || (meta && decode(meta[1]));
    const number = own?.number || (meta && Number(meta[2]));
    if (!round || !number) continue;
    // "Round Two" and "R2" are the same round: one name for both ("Round 2").
    heats.push({ id, round: surfRoundName(round), number, state, surfers: block.split(/<div\s+class="hot-heat-athlete hot-heat-athlete--/).slice(1).map((b) => parseSurfer(b, names)) });
  }
  return { rounds, heats };
}
