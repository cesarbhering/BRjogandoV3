// Dota 2: finds a PandaScore series' games among OpenDota's professional matches, and keeps what we show of each.
// Plain functions; the requests and storage are in server/live/dota.js.
//
// The two have no id in common, but both have each game's length, to the second, and it's the same number. With a
// start close by and a team's name in common (or a neighbouring game of the series that has one), it's that game.
// Who was on which side needs no names: the side that won is the team PandaScore says won.
const LENGTH_SLACK_S = 2;
const START_SLACK_S = 45 * 60; // PandaScore's start is the broadcast's, up to some minutes off

const plain = (name) =>
  String(name || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\b(team|gaming|esports?|e-sports|club)\b/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
const sameTeam = (a, b) => {
  const [x, y] = [plain(a), plain(b)];
  return !!x && !!y && (x === y || (Math.min(x.length, y.length) >= 3 && (x.includes(y) || y.includes(x))));
};

/** The games of a match that are over and have what identifies them. */
export const gamesToFind = (match) => (match.games || []).filter((g) => g.status === "finished" && !g.forfeit && g.length > 0 && g.winner?.id && g.begin_at);

/** pro: [{ id, start (s), seconds, radiant, dire }]. Returns Map(position -> OpenDota match id). */
export function findGames(match, pro) {
  const names = (match.opponents || []).flatMap(({ opponent }) => [opponent?.name, opponent?.acronym]);
  const candidates = [];
  for (const game of gamesToFind(match)) {
    const start = Date.parse(game.begin_at) / 1000;
    for (const p of pro)
      if (Math.abs(p.seconds - game.length) <= LENGTH_SLACK_S && Math.abs(p.start - start) <= START_SLACK_S)
        candidates.push({
          position: game.position,
          id: p.id,
          teams: [plain(p.radiant), plain(p.dire)].sort().join("|"),
          named: names.some((name) => sameTeam(name, p.radiant) || sameTeam(name, p.dire)),
          off: Math.abs(p.seconds - game.length) * 10_000 + Math.abs(p.start - start),
        });
  }
  const known = new Set(candidates.filter((c) => c.named).map((c) => c.teams));
  const found = new Map();
  for (const c of candidates.filter((c) => c.named || known.has(c.teams)).sort((a, b) => a.off - b.off))
    if (!found.has(c.position) && ![...found.values()].includes(c.id)) found.set(c.position, c.id);
  return found;
}

const number = (value) => (Number.isFinite(value) ? value : null);

/**
 * What we keep of a game, about 1 KB of OpenDota's 400: { position, seconds, winnerId, sourceId, gold, sides: [a, b] }, sides in the
 * order of the match's opponents. gold: the first one's advantage each minute (negative: behind), or null
 * while OpenDota hasn't read the game's replay.
 */
export function toDetails(raw, game, match) {
  const ids = match.opponents.map((o) => o.opponent.id);
  const winner = ids.indexOf(game.winner.id);
  if (winner === -1 || typeof raw?.radiant_win !== "boolean" || raw.players?.length !== 10) return null;
  const radiant = raw.radiant_win ? winner : 1 - winner; // which opponent was Radiant
  const side = (index) => {
    const isRadiant = index === radiant;
    const draft = (raw.picks_bans || []).filter((p) => (p.team === 0) === isRadiant).sort((a, b) => a.order - b.order);
    return {
      teamId: ids[index],
      radiant: isRadiant,
      kills: number(isRadiant ? raw.radiant_score : raw.dire_score),
      bans: draft.filter((p) => !p.is_pick).map((p) => p.hero_id),
      players: raw.players
        .filter((p) => p.isRadiant === isRadiant)
        .map((p) => ({
          name: p.name || p.personaname || null,
          hero: p.hero_id,
          level: number(p.level),
          kills: number(p.kills),
          deaths: number(p.deaths),
          assists: number(p.assists),
          netWorth: number(p.net_worth),
          goldPerMin: number(p.gold_per_min),
          lastHits: number(p.last_hits),
        }))
        .sort((a, b) => (b.netWorth || 0) - (a.netWorth || 0)),
    };
  };
  const gold = raw.radiant_gold_adv?.length > 1 ? raw.radiant_gold_adv.map((n) => Math.round(radiant === 0 ? n : -n) || 0) : null;
  return { position: game.position, seconds: raw.duration, winnerId: game.winner.id, sourceId: raw.match_id, gold, sides: [side(0), side(1)] };
}

// ---- The game being played ---------------------------------------------------------------------

const LIVE_START_SLACK_S = 45 * 60;
const closeness = (opponent, name) =>
  Math.max(...[opponent?.name, opponent?.acronym].map((own) => (plain(own) && plain(own) === plain(name) ? 2 : sameTeam(own, name) ? 1 : 0)));

/**
 * The live game of a running match among OpenDota's live games (/live), as we show it, or null. A team plays one game
 * at a time, so one name is enough; the names also say who is Radiant ("Spirit" and "Spirit Academy" can be in the same match).
 * { position, sourceId, seconds, at (ms), lead (gold, for the first opponent), sides: [{ teamId, radiant, kills, players: [{ name, hero }] }] }
 */
export function findLiveGame(match, live) {
  const game = (match.games || []).find((g) => g.status === "running" && g.begin_at);
  const opponents = (match.opponents || []).map((o) => o.opponent);
  if (!game || opponents.length !== 2) return null;
  const start = Date.parse(game.begin_at) / 1000;
  let best = null;
  for (const g of live) {
    // Over (they stay in the list a while), or of another moment.
    if (g.deactivate_time || Math.abs(g.last_update_time - g.game_time - start) > LIVE_START_SLACK_S) continue;
    const straight = closeness(opponents[0], g.team_name_radiant) + closeness(opponents[1], g.team_name_dire);
    const crossed = closeness(opponents[1], g.team_name_radiant) + closeness(opponents[0], g.team_name_dire);
    if (straight === crossed) continue;
    const score = Math.max(straight, crossed);
    if (!best || score > best.score) best = { g, score, radiant: straight > crossed ? 0 : 1 };
  }
  if (!best) return null;
  const { g, radiant } = best;
  const side = (index) => {
    const isRadiant = index === radiant;
    return {
      teamId: opponents[index].id,
      radiant: isRadiant,
      kills: number(isRadiant ? g.radiant_score : g.dire_score) ?? 0,
      players: (g.players || []).filter((p) => (p.team === 0) === isRadiant).map((p) => ({ name: p.name || null, hero: p.hero_id || null })),
    };
  };
  return {
    position: game.position,
    sourceId: Number(g.match_id),
    seconds: Math.max(0, g.game_time),
    at: g.last_update_time * 1000,
    lead: (radiant === 0 ? g.radiant_lead : -g.radiant_lead) || 0,
    sides: [side(0), side(1)],
  };
}

/** Adds a reading to the gold of a live game, one value a minute: { start (first minute seen), values }. */
export function addReading(gold, seconds, lead) {
  const minute = Math.floor(seconds / 60);
  if (!gold) return { start: minute, values: [lead] };
  const values = [...gold.values];
  const last = gold.start + values.length - 1;
  if (minute < last) return gold;
  // Minutes nobody read (a slow answer) are on the way from one value to the other.
  const from = values.at(-1);
  for (let m = last + 1; m < minute; m++) values.push(Math.round(from + ((lead - from) * (m - last)) / (minute - last)));
  if (minute === last) values[values.length - 1] = lead;
  else values.push(lead);
  return { start: gold.start, values };
}
