// League of Legends, the game being played, from LoL Esports (server/utils/lolesports.js): plain functions, the requests
// are in lol.js. What comes out has the shape of Dota's live game (dotaMatch.js, findLiveGame), so the modal shows both alike.
import { closeness } from "./gameMatch.js";

// A LoL Esports team ({ name, code }) against a PandaScore opponent.
const fit = (opponent, team) => Math.max(closeness(opponent, team?.name), closeness(opponent, team?.code));

/**
 * Which of LoL Esports' live events (getLive: data.schedule.events) is this PandaScore match, or null. Both teams must
 * fit, in either order: "Academy" teams play in other leagues at the same time.
 */
export function findLiveEvent(match, events) {
  const opponents = (match.opponents || []).map((o) => o.opponent);
  if (opponents.length !== 2) return null;
  let best = null;
  for (const event of events || []) {
    const teams = event?.match?.teams;
    if (event.type !== "match" || event.state !== "inProgress" || teams?.length !== 2) continue;
    for (const [a, b] of [[teams[0], teams[1]], [teams[1], teams[0]]]) {
      const [x, y] = [fit(opponents[0], a), fit(opponents[1], b)];
      if (x && y && (!best || x + y > best.score)) best = { event, score: x + y };
    }
  }
  return best?.event || null;
}

/** "2026-11-14T20:12:00Z": what the feed takes, a multiple of ten seconds, `behindMs` ago (its newest frames come late). */
export const feedTime = (now, behindMs = 60_000) => new Date(Math.floor((now - behindMs) / 10_000) * 10_000).toISOString().replace(".000Z", "Z");

// "GEN Kiin" -> "Kiin": the feed puts the team's code before each name.
const playerName = (name, code) => {
  const text = String(name || "").trim();
  return code && text.toUpperCase().startsWith(`${code.toUpperCase()} `) ? text.slice(code.length + 1) : text || null;
};

/**
 * The game being played, as the modal shows it, or null when it can't be told (an unknown team, a game over).
 * details: getEventDetails' data.event (teams with ids); window: the feed's answer; startedAt: ms of the game's first
 * frame (the clock), or null; now: when the feed answered, so a reading's age is ours, not the feed's.
 * { position, sourceId, seconds, at, lead, sides: [{ teamId, blue, kills, gold, towers, dragons, barons, bans,
 *   players: [{ name, hero (champion id, as Data Dragon names them), level, kills, deaths, assists, netWorth, lastHits }] }] }
 */
export function toLolLiveGame(match, details, window, startedAt, now = Date.now()) {
  const frame = window?.frames?.at(-1);
  const meta = window?.gameMetadata;
  const teams = details?.match?.teams || [];
  const game = (details?.match?.games || []).find((g) => g.id === window?.esportsGameId);
  const opponents = (match.opponents || []).map((o) => o.opponent);
  if (!frame || !meta || !game || opponents.length !== 2 || frame.gameState === "finished") return null;
  const blueTeam = teams.find((t) => t.id === meta.blueTeamMetadata?.esportsTeamId);
  const [zero, one] = [fit(opponents[0], blueTeam), fit(opponents[1], blueTeam)];
  if (zero === one) return null; // can't tell who is blue
  const blue = zero > one ? 0 : 1;
  const side = (index) => {
    const isBlue = index === blue;
    const team = isBlue ? frame.blueTeam : frame.redTeam;
    const players = (isBlue ? meta.blueTeamMetadata : meta.redTeamMetadata)?.participantMetadata || [];
    const code = teams.find((t) => t.id === (isBlue ? meta.blueTeamMetadata : meta.redTeamMetadata)?.esportsTeamId)?.code;
    return {
      teamId: opponents[index].id,
      blue: isBlue,
      kills: team?.totalKills ?? 0,
      gold: team?.totalGold ?? null,
      towers: team?.towers ?? null,
      dragons: Array.isArray(team?.dragons) ? team.dragons.length : null,
      barons: team?.barons ?? null,
      bans: [],
      players: [...players]
        .sort((a, b) => a.participantId - b.participantId) // top, jungle, mid, bot, support
        .map((p) => {
          const numbers = (team?.participants || []).find((q) => q.participantId === p.participantId) || {};
          return {
            name: playerName(p.summonerName, code),
            hero: p.championId || null,
            level: numbers.level ?? null,
            kills: numbers.kills ?? null,
            deaths: numbers.deaths ?? null,
            assists: numbers.assists ?? null,
            netWorth: numbers.totalGold ?? null,
            lastHits: numbers.creepScore ?? null,
          };
        }),
    };
  };
  const sides = [side(0), side(1)];
  const frameAt = Date.parse(frame.rfc460Timestamp);
  return {
    position: game.number,
    sourceId: window.esportsGameId,
    seconds: startedAt && frameAt > startedAt ? Math.round((frameAt - startedAt) / 1000) : 0,
    at: now,
    lead: (sides[0].gold ?? 0) - (sides[1].gold ?? 0),
    sides,
  };
}
