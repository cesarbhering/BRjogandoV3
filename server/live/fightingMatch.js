// Fighting games: turns start.gg's sets into matches in PandaScore's shape, and decides which ones we show. Plain functions;
// the requests and lists are in fighting.js.
import { FIGHTING_ID_START } from "../../shared/utils/fighting.js";

/** start.gg videogame id -> ours. The slug is our own, like Arena of Valor's. */
export const FIGHTING_GAMES = new Map([
  [43868, { id: FIGHTING_ID_START + 43868, name: "Street Fighter 6", slug: "street-fighter-6" }],
  [49783, { id: FIGHTING_ID_START + 49783, name: "Tekken 8", slug: "tekken-8" }],
]);

// Brazilians who don't say their country on start.gg: their player id there (start.gg/user/… has it in its API).
export const BRAZILIAN_PLAYERS = new Set([]);

// ---- Which events and matches -------------------------------------------------------------------

// Only S-tier and A-tier events (owner, 2026-12-13). start.gg has no tiers, so these are ours, from a year of its events. Size
// alone would be wrong: online weeklies draw 300 players and Capcom Cup a few dozen.
const TOP = 8;
const BIG = 256;
const S_TIER = [/^evo\b/i, /^capcom cup\b/i, /^tekken world tour\b.*\bfinals?\b/i, /^esports world cup\b/i, /^combo breaker \d{4}/i];
const A_TIER = [/^frosty faustings/i, /^ceo \d{4}/i, /^east coast throwdown/i, /^ultimate fighting arena/i, /^takedown \d{4}/i, /^(bam \d+|battle arena melbourne)/i, /^tekken world tour\b/i, /^red bull kumite/i,
  // Brazil's own majors.
  /^battle coliseum/i, /^treta championship/i];
// Capcom's official circuit: online, dozens of regions. Brazil's always, the others when big.
const WORLD_WARRIOR = /\bworld warrior\b/i;
const BRAZIL = /\bbra[sz]il\b/i;

/** "s", "a" or null. event: { entrants, online, country, tournament: { name } }. */
export function tierOf({ entrants, online, country, tournament: { name } }) {
  if (S_TIER.some((pattern) => pattern.test(name))) return /\b(lcq|qualifiers?)\b/i.test(name) ? "a" : "s";
  if (A_TIER.some((pattern) => pattern.test(name))) return "a";
  if (WORLD_WARRIOR.test(name)) return country === "BR" || BRAZIL.test(name) || entrants >= BIG ? "a" : null;
  return !online && entrants >= BIG ? "a" : null;
}

/** An event we show: one against one, S or A tier. */
export const isFollowed = (event) => event.singles && !!event.tier;

/**
 * The top 8 of every followed event, plus every match of a Brazilian at an event abroad. In Brazil nearly everyone is
 * Brazilian, and one tournament has over 200 matches.
 */
export const isWanted = (set, event) => {
  const sides = (set.slots || []).map((slot) => slot?.entrant);
  if (sides.length !== 2 || sides.some((e) => e?.participants?.length !== 1 || !e.participants[0].player?.id)) return false;
  if (!/^\d+$/.test(String(set.id))) return false; // "preview_…": a bracket that isn't final yet
  const inTop = set.lPlacement > 0 && set.lPlacement <= TOP;
  return inTop || (event.country !== "BR" && sides.some((e) => nationalityOf(e.participants[0].player) === "BR"));
};

// ---- Pieces of a match ----------------------------------------------------------------------------

// Country names in English, as start.gg has them -> ISO code.
const codes = new Map([["Turkey", "TR"], ["Czech Republic", "CZ"], ["Hong Kong", "HK"], ["Macau", "MO"], ["Ivory Coast", "CI"], ["Korea, Republic of", "KR"], ["Russian Federation", "RU"], ["Viet Nam", "VN"]].map(([name, code]) => [name.toLowerCase(), code]));
const names = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
for (let a = 65; a <= 90; a++)
  for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b);
    const name = names.of(code)?.toLowerCase();
    // Old codes have the name of today's country (DD: Germany); the first to claim a name keeps it, and these come first.
    if (name && !codes.has(name)) codes.set(name, Intl.getCanonicalLocales(`und-${code}`)[0].slice(4) || code);
  }
export const countryCode = (name) => codes.get(String(name || "").trim().toLowerCase()) || null;
export const nationalityOf = (player) => (BRAZILIAN_PLAYERS.has(Number(player?.id)) ? "BR" : countryCode(player?.user?.location?.country));

/** "Losers Semi-Final" -> "Losers bracket semifinal": the words the rest of the site translates and understands. */
export function roundName(text) {
  return String(text || "")
    .replace(/^(winners|losers)\s+(?!bracket)/i, "$1 bracket ")
    .replace(/semi-final/i, "semifinal")
    .replace(/quarter-final/i, "quarterfinal")
    .replace(/(bracket) (.)/i, (_, word, letter) => `${word} ${letter.toLowerCase()}`)
    .trim();
}

const iso = (seconds) => (seconds ? new Date(seconds * 1000).toISOString().replace(".000Z", "Z") : null);

function streamsOf(stream) {
  const name = String(stream?.streamName || "");
  const url =
    stream?.streamSource === "TWITCH" && /^\w{2,30}$/.test(name)
      ? `https://www.twitch.tv/${name}`
      : stream?.streamSource === "YOUTUBE" && /^UC[\w-]{20,}$/.test(stream.streamId || "")
        ? `https://www.youtube.com/channel/${stream.streamId}`
        : null;
  // name: YouTube's link has the channel's code, not its name.
  return url ? [{ raw_url: url, name, embed_url: null, language: null, official: true, main: true }] : [];
}

/** start.gg: 2 is being played, 3 is over; the rest hasn't started. */
const STATUS = { 2: "running", 3: "finished" };

/**
 * A set as a PandaScore match. event: { id, name, slug, tier, entrants, country, online, start, gameId, tournament: { id, name, image } }.
 * A score of -1 is a disqualification: the other side won by walkover.
 */
export function toMatch(set, event) {
  const sides = set.slots.map((slot) => {
    const { gamerTag, player } = slot.entrant.participants[0];
    return { entrant: slot.entrant.id, score: slot.standing?.stats?.score?.value, id: FIGHTING_ID_START + Number(player.id), name: gamerTag || player.gamerTag, nationality: nationalityOf(player) };
  });
  const round = roundName(set.fullRoundText);
  const winner = sides.find((side) => side.entrant === set.winnerId) || null;
  return {
    id: FIGHTING_ID_START + Number(set.id),
    name: `${round ? `${round}: ` : ""}${sides[0].name} vs ${sides[1].name}`,
    slug: null,
    status: STATUS[set.state] || "not_started",
    begin_at: iso(set.startedAt || set.startAt || set.completedAt),
    scheduled_at: iso(set.startAt || set.startedAt || set.completedAt),
    end_at: set.state === 3 ? iso(set.completedAt) : null,
    modified_at: iso(set.updatedAt || set.completedAt || set.startedAt),
    number_of_games: set.totalGames || null,
    match_type: "best_of",
    forfeit: sides.some((side) => side.score === -1),
    draw: false,
    winner_id: winner?.id || null,
    winner_type: "Player",
    results: sides.map((side) => ({ player_id: side.id, score: Math.max(0, side.score || 0) })),
    opponents: sides.map((side) => ({ type: "Player", opponent: { id: side.id, name: side.name, acronym: null, slug: null, nationality: side.nationality, image_url: null } })),
    videogame: FIGHTING_GAMES.get(event.gameId),
    league: { id: FIGHTING_ID_START + event.tournament.id, name: event.tournament.name, image_url: event.tournament.image || null },
    serie: null,
    tournament: {
      id: FIGHTING_ID_START + event.id,
      name: set.lPlacement > 0 && set.lPlacement <= TOP ? `Top ${TOP}` : "Bracket",
      tier: event.tier || "c",
      type: event.online ? "online" : "offline",
      country: event.online ? null : event.country,
      has_bracket: true,
    },
    streams_list: streamsOf(set.stream),
    games: [],
    source: { name: "start.gg", url: `https://www.start.gg/${event.slug}` },
  };
}

/** Of a finished match, how far it was in the event: its loser's place (2 for the grand final). */
export const placeOf = (set) => set.lPlacement || 999;
