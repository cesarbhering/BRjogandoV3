// Reading Wikipedia's wikitext (never its HTML): the list of scheduled events, each event's card and the roster's
// countries. Plain functions, no requests, so tests/ufc.test.mjs runs them alone. The markup is as of 2026-12-16;
// a change of it shows as "[ufc] … nothing read" in the log.
//
// Anyone can edit these pages: what's read becomes short plain text, never markup and never a link.
import { ufcCountryCode } from "./countries.js";

const ENTITIES = { nbsp: " ", amp: "&", ndash: "–", mdash: "—", quot: '"', apos: "'" };

/** Wikitext without comments and references. */
export const withoutRefs = (text) =>
  String(text || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*\/>/gi, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "");

/** A piece of wikitext as short plain text. */
export function plainText(text, max = 80) {
  return withoutRefs(text)
    .replace(/\[\[(?:[^[\]|]*\|)?([^[\]]*)\]\]/g, "$1")
    .replace(/\[https?:\/\/\S+\s*([^\]]*)\]/g, "$1")
    .replace(/\{\{[^{}]*\}\}/g, "")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/'{2,}/g, "")
    .replace(/&(\w+);/g, (all, name) => ENTITIES[name] ?? all)
    .replace(/[\p{Cc}<>{}[\]|]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/** A name for comparing: no accents, case or punctuation. */
export const nameKey = (name) =>
  String(name || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ł/gi, "l")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

// "[[Page (fighter)|Name]] (c)" -> the name, the page (namesakes share a name, never a page), champion or not.
function fighterOf(cell) {
  const text = withoutRefs(cell).trim();
  const champion = /\((?:c|ic)\)\s*$/i.test(text);
  const bare = text.replace(/\s*\((?:c|ic)\)\s*$/i, "");
  const page = /^\[\[([^[\]|#]+)/.exec(bare)?.[1]?.trim() || null;
  return { name: plainText(bare, 48).replace(/\s+\((?:fighter|mixed martial artist)\)$/i, ""), page, champion };
}

// Where the template starting at text[from] ("{{…") ends, and its parameters (pipes inside links or templates don't count).
function templateAt(text, from) {
  const params = [];
  let depth = 0, start = from + 2;
  for (let i = from; i < text.length - 1; i++) {
    const two = text.slice(i, i + 2);
    if (two === "{{" || two === "[[") {
      depth++;
      i++;
    } else if (two === "}}" || two === "]]") {
      depth--;
      if (!depth) {
        params.push(text.slice(start, i));
        return { params: params.map((p) => p.trim()), end: i + 2 };
      }
      i++;
    } else if (text[i] === "|" && depth === 1) {
      params.push(text.slice(start, i));
      start = i + 1;
    }
  }
  return null;
}

// Cells of a table row: "|a", "|a||b", "|rowspan=2|a". Continued lines join their cell.
function cellsOf(row) {
  const cells = [];
  for (const line of row.split("\n")) {
    if (/^\s*\|[}+-]/.test(line) || /^\s*!/.test(line)) continue;
    if (/^\s*\|/.test(line)) {
      for (const part of line.replace(/^\s*\|/, "").split("||")) {
        const attrs = /^((?:\s*[\w-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s|"']+))+)\s*\|(?!\|)/.exec(part);
        cells.push({ span: Number(/rowspan\s*=\s*["']?(\d+)/i.exec(attrs?.[1] || "")?.[1] || 1), text: (attrs ? part.slice(attrs[0].length) : part).trim() });
      }
    } else if (cells.length && line.trim()) cells.at(-1).text += ` ${line.trim()}`;
  }
  return cells;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "Toronto, Ontario, Canada" -> { city: "Toronto", country: "CA" } */
export function parseLocation(text) {
  const parts = plainText(text, 120).split(",").map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return { city: null, country: null };
  const country = ufcCountryCode(parts.at(-1));
  return { city: parts.length === 1 && country ? null : parts[0], country };
}

/**
 * "List of UFC events", its "Scheduled events": [{ page, title, date, venue, city, country }], soonest first. Only
 * events with a page of their own and a day: without a page there's no card, so nobody Brazilian to show yet.
 */
export function parseSchedule(wikitext) {
  const table = /==+\s*Scheduled events\s*==+\s*(\{\|[\s\S]*?\n\|\})/i.exec(withoutRefs(wikitext))?.[1];
  if (!table) return [];
  const carried = []; // per column: a cell spanning down, and for how many more rows
  const events = [];
  for (const row of table.split(/\n\|-[^\n]*/).slice(1)) {
    const cells = cellsOf(row);
    if (!cells.length) continue;
    const values = [];
    for (let column = 0; column < 4; column++) {
      if (carried[column]?.left > 0) {
        carried[column].left--;
        values.push(carried[column].text);
        continue;
      }
      const cell = cells.shift() || { span: 1, text: "" };
      carried[column] = { left: cell.span - 1, text: cell.text };
      values.push(cell.text);
    }
    const [name, when, venue, where] = values;
    const page = /^\[\[([^[\]|#]+)(?:\||\]\])/.exec(name)?.[1]?.trim();
    const day = /\{\{\s*dts\s*\|\s*(\d{4})\s*\|\s*(\w+)\s*\|\s*(\d{1,2})/i.exec(when);
    if (!page || !day) continue;
    const month = /^\d+$/.test(day[2]) ? Number(day[2]) : MONTHS.indexOf(day[2].slice(0, 3).toLowerCase()) + 1;
    if (month < 1 || month > 12) continue;
    events.push({
      page,
      title: plainText(name),
      date: `${day[1]}-${String(month).padStart(2, "0")}-${day[3].padStart(2, "0")}`,
      venue: plainText(venue, 60) || null,
      ...parseLocation(where),
    });
  }
  return events.sort((a, b) => a.date.localeCompare(b.date));
}

function titleOf(notes) {
  const text = plainText(notes, 200);
  const line = /\bfor the\b(.*?\b(?:championship|title)\b)/i.exec(text);
  if (!line) return null;
  return /interim/i.test(line[1]) ? "interim" : "title";
}

/** 0 (the first named won), "draw", "nc", or null while it isn't decided. */
function winnerOf(verb, method) {
  if (/^def/i.test(plainText(verb))) return 0;
  const how = plainText(method);
  if (/^(no[ -]contest|nc\b)/i.test(how)) return "nc";
  if (/\bdraw\b/i.test(how)) return "draw";
  return null;
}

/**
 * An event's page: { title, bouts }. The card in its order (the main event first), then the bouts only announced.
 * A bout: { id, weight, sides: [{ name, page, champion }], winner, method, round, time, title }.
 */
export function parseCard(wikitext) {
  const text = withoutRefs(wikitext);
  const title = plainText(/\{\{\s*Infobox MMA event[\s\S]*?\n\s*\|\s*name\s*=([^\n]*)/i.exec(text)?.[1] || "", 90) || null;
  const bouts = new Map();
  const add = (bout) => {
    const id = bout.sides.map((side) => nameKey(side.name).replaceAll(" ", "-")).sort().join("_");
    if (bout.sides.every((side) => side.name && !/^(tba|tbd)$/i.test(side.name)) && !bouts.has(id)) bouts.set(id, { id, ...bout });
  };

  const start = /\{\{\s*MMAevent bout\s*(?=\|)/gi;
  for (let found; (found = start.exec(text)); ) {
    const template = templateAt(text, found.index);
    if (!template) break;
    start.lastIndex = template.end;
    const [, weight = "", a = "", verb = "", b = "", method = "", round = "", time = "", notes = ""] = template.params;
    const winner = winnerOf(verb, method);
    add({
      weight: plainText(weight, 40),
      sides: [fighterOf(a), fighterOf(b)],
      winner,
      method: winner == null ? null : plainText(method, 90) || null,
      round: winner == null ? null : Number(/^\d$/.exec(round.trim())?.[0]) || null,
      time: winner == null ? null : /^\d{1,2}:\d\d/.exec(time.trim())?.[0] || null,
      title: titleOf(notes),
    });
  }

  const announced = /\n==+\s*Announced bouts\s*==+\n([\s\S]*?)(?=\n==|$)/i.exec(text)?.[1] || "";
  for (const line of announced.split("\n")) {
    const found = /^\*+\s*(.+?)\s+bout\s*:\s*(.+?)\s+vs\.?\s+(.+?)\s*$/i.exec(line);
    if (found) add({ weight: plainText(found[1], 40), sides: [fighterOf(found[2]), fighterOf(found[3])], winner: null, method: null, round: null, time: null, title: null });
  }
  return { title, bouts: [...bouts.values()] };
}

/** The roster's flags: { "gabriel bonfim": "BR", "page:bruno silva fighter": "BR" }, names and pages both. */
export function parseRoster(wikitext) {
  const flags = {};
  const shared = new Set(); // a name two fighters of different countries have: only their pages tell
  for (const [, country, line] of withoutRefs(wikitext).matchAll(/\{\{\s*#invoke:flag\s*\|\s*icon\s*\|([^|}]+)[^}]*\}\}[^\n]*\n\s*\|([^\n]+)/gi)) {
    const code = ufcCountryCode(country);
    if (!code) continue;
    const cell = cellsOf(`|${line}`)[0]?.text || "";
    const sorted = /\{\{\s*sortname\s*\|([^{}]*)\}\}/i.exec(cell);
    let name, page;
    if (sorted) {
      const [first = "", last = "", link] = sorted[1].split("|").filter((part) => !part.includes("=")).map((part) => part.trim());
      name = plainText(`${first} ${last}`, 48);
      page = /nolink\s*=/.test(sorted[1]) ? null : link || name;
    } else ({ name, page } = fighterOf(cell));
    if (!name) continue;
    if (page) flags[`page:${nameKey(page)}`] = code;
    const key = nameKey(name);
    if (flags[key] && flags[key] !== code) shared.add(key);
    flags[key] = code;
  }
  for (const key of shared) delete flags[key];
  return flags;
}

/** A fighter's country by the roster: by page, else by name. */
export const countryOf = (side, flags) => (side.page && flags[`page:${nameKey(side.page)}`]) || flags[nameKey(side.name)] || null;
