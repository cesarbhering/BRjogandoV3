// UFC, for the server and the browser: an event's state, how its names and places read, and the Brazilians' score.
// The data comes from server/ufc/ (cards from Wikipedia, start times from UFCalendar).

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const MAIN_CARD_MS = 5 * HOUR; // past this from the main card's start, it's over whatever the sources say
const NO_MAIN_MS = 9 * HOUR; // the same from the first fight, without a main card time
const NO_TIME_MS = 40 * HOUR; // an event with only a date: from its 00:00 UTC, so any venue's night has ended

export const FIGHT_WEEK_MS = 6 * DAY; // the home page's strip, before an event
export const JUST_OVER_MS = 18 * HOUR; // and after its main card started, with the results

export const UFC_WATCH = { name: "Paramount+", pt: "https://www.paramountplus.com/br/", en: "https://www.paramountplus.com/" };
export const ufcWatchUrl = (locale) => (String(locale).startsWith("pt") ? UFC_WATCH.pt : UFC_WATCH.en);

export const ufcEventPath = (key) => `/ufc/${key}`;
/** An event's chat room (server/chat/validate.js). id: Wikipedia's page id, which survives renames. */
export const ufcRoom = (id) => `ufc:${id}`;

export const isBrazilianFighter = (side) => side?.country === "BR";
export const hasBrazilian = (bout) => bout.sides.some(isBrazilianFighter);
export const isDerby = (bout) => bout.sides.every(isBrazilianFighter);
export const isSettled = (bout) => bout.winner != null;

/** When an event counts from: its main card, else its first fight, else noon UTC of its date. */
export const ufcEventAt = (event) => Date.parse(event.mainAt || event.startsAt || `${event.date}T12:00:00Z`);

/** When results may be believed: Wikipedia can be edited by anyone, and nobody wins before the first fight. */
export function resultsAllowed(event, now = Date.now()) {
  return now >= (event.startsAt ? Date.parse(event.startsAt) : Date.parse(`${event.date}T00:00:00Z`));
}

/**
 * "upcoming", "live" or "over". Never "live" without a start time: we wouldn't know.
 * bouts: every bout of the card, in its order, the main event first.
 */
export function ufcState(event, now = Date.now()) {
  if (resultsAllowed(event, now) && (event.completed || (event.bouts?.length && isSettled(event.bouts[0])))) return "over";
  if (!event.startsAt) return now >= Date.parse(`${event.date}T00:00:00Z`) + NO_TIME_MS ? "over" : "upcoming";
  const start = Date.parse(event.startsAt);
  if (now < start) return "upcoming";
  const end = event.mainAt ? Date.parse(event.mainAt) + MAIN_CARD_MS : start + NO_MAIN_MS;
  return now < end ? "live" : "over";
}

/** The one event of the home page's strip: on now, else just over, else the next one of this week. */
export function pickStrip(events, now = Date.now()) {
  const withState = events.map((event) => ({ event, state: event.state || ufcState(event, now), at: ufcEventAt(event) })).sort((a, b) => a.at - b.at);
  const found =
    withState.find((e) => e.state === "live") ||
    withState.findLast((e) => e.state === "over" && now - e.at < JUST_OVER_MS) ||
    withState.find((e) => e.state === "upcoming" && e.at - now <= FIGHT_WEEK_MS);
  return found?.event || null;
}

/** A bout with the Brazilian first (on the left, everywhere). */
export function orient(bout) {
  if (!isBrazilianFighter(bout.sides[1]) || isBrazilianFighter(bout.sides[0])) return bout;
  return { ...bout, sides: [bout.sides[1], bout.sides[0]], winner: bout.winner === 0 ? 1 : bout.winner === 1 ? 0 : bout.winner };
}

/**
 * Brazil against the rest: { wins, losses, derbies, counted }. A Brazilian against a Brazilian is left out, and so
 * are draws and no contests. counted: whether any bout can count at all (without one there's no score to show).
 */
export function brazilScore(bouts) {
  const score = { wins: 0, losses: 0, derbies: 0, counted: false };
  for (const bout of bouts.filter(hasBrazilian)) {
    if (isDerby(bout)) {
      score.derbies++;
      continue;
    }
    score.counted = true;
    const { sides, winner } = orient(bout);
    if (winner === 0) score.wins++;
    else if (winner === 1 && sides[1]) score.losses++;
  }
  return score;
}

/** The Brazilian bouts for a strip with little room: still to be fought first, each group in the card's order. */
export const nextFirst = (bouts) => [...bouts.filter((b) => !isSettled(b)), ...bouts.filter(isSettled)];

const PARTICLES = /^(de|da|do|das|dos|del|della|van|von|le|la|saint|st\.?)$/i;
/** "Douglas da Lapa" -> { first: "Douglas", last: "da Lapa" }; "Sean Clancy Jr." -> last "Clancy". */
export function splitName(name) {
  const words = String(name || "").trim().replace(/\s+(Jr|Sr)\.?$/i, "").split(/\s+/);
  let from = words.length - 1;
  while (from > 1 && PARTICLES.test(words[from - 1])) from--;
  return { first: words.slice(0, from).join(" "), last: words.slice(from).join(" ") };
}

const WEIGHTS = {
  strawweight: "Palha", flyweight: "Mosca", bantamweight: "Galo", featherweight: "Pena", lightweight: "Leve",
  welterweight: "Meio-médio", middleweight: "Médio", "light heavyweight": "Meio-pesado", heavyweight: "Pesado",
};
/** "Women's Bantamweight" -> "Galo feminino"; a weight we don't know stays as written. */
export function ufcWeight(weight, locale) {
  const text = String(weight || "");
  if (!String(locale).startsWith("pt")) return text;
  const [, women, name] = /^(women['’]s\s+)?(.*)$/i.exec(text.trim());
  const catchweight = /^catchweight\s*(?:\(([\d.]+)\s*lb\))?/i.exec(name);
  if (catchweight) return catchweight[1] ? `Peso casado (${catchweight[1]} lb)` : "Peso casado";
  const known = WEIGHTS[name.toLowerCase()];
  return known ? `${known}${women ? " feminino" : ""}` : text;
}

/** "UFC 336: Van vs. Kape" -> "UFC 336: Van x Kape" in Portuguese. */
export const ufcTitle = (title, locale) => (String(locale).startsWith("pt") ? String(title).replace(/\s+vs\.?\s+/g, " x ") : String(title));

const SHORT_COUNTRIES = { US: { pt: "EUA", en: "USA" }, AE: { pt: "Emirados Árabes", en: "UAE" }, "GB-ENG": { pt: "Inglaterra", en: "England" }, "GB-SCT": { pt: "Escócia", en: "Scotland" }, "GB-WLS": { pt: "País de Gales", en: "Wales" } };
export function ufcCountry(code, locale) {
  if (!code) return "";
  const short = SHORT_COUNTRIES[code]?.[String(locale).startsWith("pt") ? "pt" : "en"];
  if (short) return short;
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
}

/** Where it happens: "Scotiabank Arena · Toronto, Canadá". */
export function ufcPlace(event, locale) {
  const where = [event.city, ufcCountry(event.country, locale)].filter(Boolean).join(", ");
  return [event.venue, where].filter(Boolean).join(" · ");
}
