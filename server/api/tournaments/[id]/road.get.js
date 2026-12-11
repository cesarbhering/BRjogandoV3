// Everything the "road to the title" section of the match modal needs about one tournament (a stage
// of a series, like "Playoffs" or "Group A"):
// GET /api/tournaments/<PandaScore tournament id>/road
//
// - stages: every stage of the series in order (Group stage → Playoffs → …), marked done/current/next
// - kind "bracket": rounds of the bracket, each with its matches, upper/lower/final sections for
//   double elimination, and each match's previous_matches (who feeds into it, as winner or loser)
// - kind "groups": the standings (wins and losses are only in the free plan for group stages) and
//   the stage's matches by day
//
// All free-plan endpoints: 3 or 4 PandaScore requests per tournament, cached 1 minute while one
// of its matches is live, 5 minutes while the stage is on, 6 hours once it is over.
import { parseId } from "../../../match-posts";
import { isBrazilianTeam } from "../../../live/brazil";

const LIVE_MS = 60 * 1000;
const ONGOING_MS = 5 * 60 * 1000;
const OVER_MS = 6 * 60 * 60 * 1000;
const MAX_ENTRIES = 300;
const cache = new Map(); // tournament id -> { at, ttl, promise }

export default defineEventHandler(async (event) => {
  const id = parseId(getRouterParam(event, "id"));
  if (!id) throw createError({ statusCode: 400, statusMessage: "Invalid tournament id" });

  let hit = cache.get(id);
  if (!hit || Date.now() - hit.at >= hit.ttl) {
    hit = { at: Date.now(), ttl: ONGOING_MS, promise: buildRoad(id) };
    cache.set(id, hit);
    if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
    hit.promise.then((road) => (hit.ttl = road.live ? LIVE_MS : road.over ? OVER_MS : ONGOING_MS)).catch(() => {});
  }
  try {
    return await hit.promise;
  } catch (error) {
    cache.delete(id);
    if (error.status === 404) throw createError({ statusCode: 404, statusMessage: "Tournament not found" });
    console.warn(`[road] ${id}: ${error.message}`);
    throw createError({ statusCode: 502, statusMessage: "Could not load the tournament" });
  }
});

const team = (t) =>
  t ? { id: t.id, name: t.name, acronym: t.acronym || t.name, imageUrl: t.image_url, location: t.location, brazilian: isBrazilianTeam(t.id) } : null;

function slimMatch(match) {
  const scores = Object.fromEntries((match.results || []).map((r) => [r.team_id ?? r.player_id, r.score]));
  const opponents = [0, 1].map((i) => {
    const entry = match.opponents?.[i];
    if (!entry?.opponent) return null;
    return { ...team(entry.opponent), score: scores[entry.opponent.id] ?? null };
  });
  return {
    id: match.id,
    name: match.name,
    status: match.status,
    beginAt: match.begin_at || match.scheduled_at,
    bestOf: match.number_of_games || null,
    forfeit: !!match.forfeit,
    winnerId: match.winner_id,
    opponents,
    prev: (match.previous_matches || []).map((p) => ({ type: p.type, matchId: p.match_id })),
  };
}

// "Quarterfinal 4: FUT vs NAVI" -> "Quarterfinal"; "Lower bracket round 4 match 2: …" -> "Lower bracket round 4".
// PandaScore mixes "Upper Bracket Round 1" and "Upper bracket round 2", so the case is normalized.
function roundLabel(name = "") {
  const label = name.split(":")[0].replace(/\s+(match\s+)?\d+$/i, "").trim().toLowerCase() || name.toLowerCase();
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function sectionOf(label, doubleElimination) {
  if (!doubleElimination) return "main";
  if (/lower/i.test(label)) return "lower";
  if (/grand final|3rd place|third place|^final/i.test(label)) return "final";
  return "upper";
}

const isGrandFinal = (label) => (/grand final/i.test(label) ? 1 : 0);

const SECTION_ORDER = { main: 0, upper: 0, lower: 1, final: 2 };

function buildRounds(rawMatches) {
  const matches = rawMatches.map(slimMatch);
  const byId = new Map(matches.map((m) => [m.id, m]));
  // Depth = how many rounds lead into a match inside this bracket; orders the columns.
  const depth = new Map();
  const depthOf = (m, seen = new Set()) => {
    if (depth.has(m.id)) return depth.get(m.id);
    if (seen.has(m.id)) return 0;
    seen.add(m.id);
    const feeders = m.prev.map((p) => byId.get(p.matchId)).filter(Boolean);
    const value = feeders.length ? 1 + Math.max(...feeders.map((f) => depthOf(f, seen))) : 0;
    depth.set(m.id, value);
    return value;
  };
  const doubleElimination = matches.some((m) => /lower/i.test(m.name));
  const rounds = new Map();
  for (const match of matches) {
    const label = roundLabel(match.name);
    if (!rounds.has(label)) rounds.set(label, { label, section: sectionOf(label, doubleElimination), depth: -1, startsAt: Infinity, matches: [] });
    const round = rounds.get(label);
    round.matches.push(match);
    // The deepest match places the round: a few matches fed from outside the bracket (depth 0)
    // must not pull a late round to the front.
    round.depth = Math.max(round.depth, depthOf(match));
    round.startsAt = Math.min(round.startsAt, Date.parse(match.beginAt) || Infinity);
  }
  return [...rounds.values()]
    .map((round) => ({
      ...round,
      depth: Math.max(round.depth, 0),
      startsAt: Number.isFinite(round.startsAt) ? new Date(round.startsAt).toISOString() : null,
      // Bracket order inside a round: "match 1" before "match 2", whatever the schedule.
      matches: round.matches.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true })),
    }))
    .sort(
      (a, b) =>
        SECTION_ORDER[a.section] - SECTION_ORDER[b.section] ||
        a.depth - b.depth ||
        isGrandFinal(a.label) - isGrandFinal(b.label) ||
        String(a.startsAt).localeCompare(String(b.startsAt))
    );
}

async function allPages(path) {
  const results = [];
  for (let page = 1; page <= 4; page++) {
    const batch = await pandascore(`${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
    results.push(...batch);
    if (batch.length < 100) break;
  }
  return results;
}

async function buildRoad(id) {
  const tournament = await pandascore(`/tournaments/${id}`);
  const [stages, detail] = await Promise.all([
    tournament.serie_id ? pandascore(`/series/${tournament.serie_id}/tournaments?per_page=50`).catch(() => [tournament]) : [tournament],
    tournament.has_bracket
      ? allPages(`/tournaments/${id}/brackets`).then((matches) => ({ matches }))
      : Promise.all([pandascore(`/tournaments/${id}/standings?per_page=100`).catch(() => []), allPages(`/tournaments/${id}/matches`)]).then(
          ([standings, matches]) => ({ standings, matches })
        ),
  ]);

  const now = Date.now();
  const stageList = stages
    .map((stage) => ({
      id: stage.id,
      name: stage.name,
      beginAt: stage.begin_at,
      endAt: stage.end_at,
      hasBracket: !!stage.has_bracket,
      winner: team((stage.teams || []).find((t) => t.id === stage.winner_id)),
      state: stage.id === id ? "current" : stage.winner_id || (stage.end_at && Date.parse(stage.end_at) < now) ? "done" : "next",
    }))
    .sort((a, b) => String(a.beginAt).localeCompare(String(b.beginAt)) || a.id - b.id);

  const matches = detail.matches || [];
  const live = matches.some((m) => m.status === "running");
  const over = !!tournament.winner_id || (matches.length > 0 && matches.every((m) => ["finished", "canceled"].includes(m.status)));

  const base = {
    tournament: {
      id: tournament.id,
      name: tournament.name,
      league: tournament.league?.name || null,
      serie: tournament.serie?.full_name || tournament.serie?.name || null,
      tier: tournament.tier,
      prizepool: tournament.prizepool,
      champion: team((tournament.teams || []).find((t) => t.id === tournament.winner_id)),
    },
    stages: stageList,
    live,
    over,
  };

  if (tournament.has_bracket) return { ...base, kind: "bracket", rounds: buildRounds(matches) };

  const days = new Map();
  for (const match of matches.map(slimMatch).sort((a, b) => String(a.beginAt).localeCompare(String(b.beginAt)))) {
    const day = String(match.beginAt || "").slice(0, 10) || "tbd";
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(match);
  }
  return {
    ...base,
    kind: "groups",
    standings: (detail.standings || [])
      .filter((row) => row.team)
      .map((row) => ({
        rank: row.rank,
        team: team(row.team),
        wins: row.wins ?? null,
        losses: row.losses ?? null,
        gameWins: row.game_wins ?? null,
        gameLosses: row.game_losses ?? null,
      })),
    days: [...days.entries()].map(([day, list]) => ({ day, matches: list })),
  };
}
