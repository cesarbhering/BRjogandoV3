// League of Legends: reads Leaguepedia's rows into what we keep of a game. Plain functions; the requests are in lol.js.
const number = (value) => (value === "" || value == null || !Number.isFinite(Number(value)) ? null : Number(value));
const list = (value) => String(value || "").split(",").map((name) => name.trim()).filter((name) => name && name !== "None");

/** "31:12" -> 1872 */
export function toSeconds(length) {
  const parts = /^(\d+):(\d{2})$/.exec(String(length || "").trim());
  return parts ? Number(parts[1]) * 60 + Number(parts[2]) : null;
}

/** The lengths to ask for, as Leaguepedia writes them: each game's, and a second to either side. */
export const lengthsToAsk = (games) => [
  ...new Set(games.flatMap(({ length }) => [length - 1, length, length + 1].map((s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`))),
];

/** A ScoreboardGames row as gameMatch.js compares it. */
export const toCandidate = (row) => ({ id: row.id, seconds: toSeconds(row.length) ?? -1, start: Date.parse(`${String(row.at).replace(" ", "T")}Z`) / 1000, teams: [row.team1, row.team2] });

/**
 * { position, seconds, winnerId, sourceId, gold: null, sides: [a, b] }, sides in the order of the match's opponents.
 * The first team of a row is on the blue side. Who is who comes from the winner, as PandaScore has it, not from names.
 * players: the game's ScoreboardPlayers rows (side 1: the first team). A hero is its champion's name.
 */
export function toLolDetails(row, players, game, match) {
  const ids = match.opponents.map((o) => o.opponent.id);
  const winner = ids.indexOf(game.winner.id);
  const won = [row.team1, row.team2].indexOf(row.winner); // 0: the first team
  if (winner === -1 || won === -1 || players.length !== 10) return null;
  const blue = won === 0 ? winner : 1 - winner; // which opponent was the first team
  const side = (index) => {
    const n = index === blue ? 1 : 2;
    return {
      teamId: ids[index],
      blue: n === 1,
      kills: number(row[`kills${n}`]),
      gold: number(row[`gold${n}`]),
      towers: number(row[`towers${n}`]),
      dragons: number(row[`dragons${n}`]),
      barons: number(row[`barons${n}`]),
      bans: list(row[`bans${n}`]),
      players: players
        .filter((p) => Number(p.side) === n)
        .sort((a, b) => Number(a.role) - Number(b.role)) // top, jungle, mid, bot, support
        .map((p) => ({ name: p.name || null, hero: p.champion || null, kills: number(p.kills), deaths: number(p.deaths), assists: number(p.assists), netWorth: number(p.gold), lastHits: number(p.cs) })),
    };
  };
  return { position: game.position, seconds: game.length, winnerId: game.winner.id, sourceId: row.page || null, gold: null, sides: [side(0), side(1)] };
}
