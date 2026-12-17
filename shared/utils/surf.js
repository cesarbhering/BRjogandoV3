// Surf (WSL Championship Tour), for the server and the browser: countries, dates and the Brazilians' path through
// an event. The data comes from server/surf/ (read from worldsurfleague.com; facts only).

// WSL names countries in English, and some places that aren't countries (Hawaii, Tahiti): the codes for their flags
// (flagcdn.com, as shared/utils/countries.js). A name not here shows without a flag.
const CODES = {
  "Argentina": "ar", "Australia": "au", "Barbados": "bb", "Brazil": "br", "Canada": "ca", "Chile": "cl", "China": "cn",
  "Costa Rica": "cr", "Ecuador": "ec", "El Salvador": "sv", "England": "gb-eng", "Fiji": "fj", "France": "fr",
  "French Polynesia": "pf", "Germany": "de", "Great Britain": "gb", "Guadeloupe": "gp", "Hawaii": "us-hi", "India": "in",
  "Indonesia": "id", "Ireland": "ie", "Israel": "il", "Italy": "it", "Japan": "jp", "Korea": "kr", "Martinique": "mq",
  "Mexico": "mx", "Morocco": "ma", "Netherlands": "nl", "New Caledonia": "nc", "New Zealand": "nz", "Nicaragua": "ni",
  "Norway": "no", "Panama": "pa", "Peru": "pe", "Philippines": "ph", "Portugal": "pt", "Puerto Rico": "pr",
  "Reunion": "re", "Réunion": "re", "Samoa": "ws", "Scotland": "gb-sct", "Senegal": "sn", "South Africa": "za",
  "South Korea": "kr", "Spain": "es", "Sri Lanka": "lk", "Tahiti": "pf", "Taiwan": "tw", "United Kingdom": "gb",
  "United States": "us", "USA": "us", "Uruguay": "uy", "Venezuela": "ve", "Wales": "gb-wls",
};

export const BRAZIL = "Brazil";
export const isBrazilian = (surfer) => surfer?.country === BRAZIL;

/** A WSL country name in the visitor's language ("United States" -> "Estados Unidos"); places that aren't countries
 * (Hawaii, Tahiti) as WSL writes them. */
export function surfCountryName(country, locale) {
  const code = CODES[country];
  if (!code || code.includes("-")) return country || "";
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code.toUpperCase()) || country;
  } catch {
    return country;
  }
}

/** The flag of a WSL country name, or null. */
export const surfFlag = (country) => (CODES[country] ? `https://flagcdn.com/w40/${CODES[country]}.webp` : null);

/** Our address for an event: its WSL slug and year, "lexus-pipe-masters-2026". */
export const surfEventKey = (slug, year) => `${slug}-${year}`;
export const surfEventPath = (key) => `/surfe/${key}`;

/**
 * An event's chat room: by our key, not WSL's id, which events months away don't have yet. Like the address, it
 * changes if WSL renames the event.
 */
export const surfRoom = (key) => `surf:${key}`;
const SURF_ROOM = /^surf:([a-z0-9][a-z0-9-]{1,114}-20\d\d)$/;
/** The event's key, from a surf room; null for anything else. */
export const surfRoomKey = (room) => (typeof room === "string" ? SURF_ROOM.exec(room)?.[1] || null : null);

/** Today as "YYYY-MM-DD" in UTC; event dates are plain days, compared as text. */
export const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

// Days at the beach end up to 10 hours after UTC's (Hawaii, Tahiti): the window's last day too, or the event would be
// "over" at 14:00 there, in the middle of the finals. WSL's "completed" still ends it at once.
const LAST_DAY_GRACE_MS = 10 * 60 * 60 * 1000;

/** An event's state by its dates and what WSL says: "upcoming", "live" (its window is open) or "over". */
export function surfEventState(event, now = Date.now()) {
  const day = today(now);
  if (event.status === "completed" || event.call?.status === "Completed" || today(now - LAST_DAY_GRACE_MS) > event.end) return "over";
  if (day >= event.start) return "live";
  return "upcoming";
}

// WSL names rounds "Round 1" or "Round One", and the last ones "Quarterfinals", "Semifinals", "Final" (inside a round
// it calls "Bracket"): ordered by what they are, not by where they show up.
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
/** "Round One" -> "Round 1", for translateRound (shared/utils/rounds.js). */
export const surfRoundName = (name) => String(name || "").replace(/\bRound (One|Two|Three|Four|Five|Six|Seven)\b/i, (_, w) => `Round ${WORDS[w.toLowerCase()]}`);
/** Where a round comes in an event: earlier rounds first, the final last. */
export function surfRoundRank(name) {
  const n = surfRoundName(name).toLowerCase();
  if (/semi/.test(n)) return 90;
  if (/quarter/.test(n)) return 80;
  if (/final/.test(n)) return 100;
  const round = /round\s+(?:of\s+)?(\d+)/.exec(n);
  if (round) return /of/.test(n) ? 70 - Number(round[1]) / 100 : 10 + Number(round[1]);
  if (/elimination|seeding|opening/.test(n)) return 5;
  return 50;
}
const byRound = (a, b) => surfRoundRank(a.round) - surfRoundRank(b.round) || a.number - b.number;

/**
 * Each Brazilian's path through the event: [{ name, country, division, steps: [{ round, heat, state, result, score,
 * opponents: [{ name, country }] }] }], in draw order, men first. state: the heat's ("live", "upcoming", "over").
 * result: "won", "advanced", "out", or null while it isn't decided.
 */
export function brazilianPaths(event) {
  const paths = new Map();
  for (const division of event.divisions || []) {
    const heats = [...division.heats].sort(byRound);
    for (const heat of heats) {
      for (const surfer of heat.surfers.filter(isBrazilian)) {
        const key = `${division.name}:${surfer.id || surfer.name}`;
        if (!paths.has(key)) paths.set(key, { name: surfer.name, country: surfer.country, division: division.name, steps: [] });
        paths.get(key).steps.push({
          round: heat.round,
          heat: heat.number,
          state: heat.state,
          result: surfer.result,
          score: surfer.score,
          opponents: heat.surfers.filter((s) => s !== surfer).map(({ name, country, placeholder }) => ({ name, country, placeholder })),
        });
      }
    }
  }
  return [...paths.values()];
}

/** The heats with a Brazilian, live first, then the next ones in draw order: what the home page's strip says. */
export function brazilianHeats(event) {
  const order = { live: 0, upcoming: 1 };
  return (event.divisions || [])
    .flatMap((division) => division.heats.map((heat) => ({ ...heat, division: division.name })))
    .filter((heat) => heat.state in order && heat.surfers.some(isBrazilian))
    .sort((a, b) => order[a.state] - order[b.state] || byRound(a, b));
}
