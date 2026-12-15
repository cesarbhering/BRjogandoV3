// Finds a PandaScore series' games in another source (OpenDota for Dota 2, Leaguepedia for League of Legends).
//
// They have no id in common, but both have each game's length, to the second, and it's the same number. With a start
// close by and a team's name in common (or a neighbouring game of the series that has one), it's that game.
const LENGTH_SLACK_S = 2;

export const plain = (name) =>
  String(name || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\b(team|gaming|esports?|e-sports|club)\b/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
export const sameTeam = (a, b) => {
  const [x, y] = [plain(a), plain(b)];
  return !!x && !!y && (x === y || (Math.min(x.length, y.length) >= 3 && (x.includes(y) || y.includes(x))));
};

/** How well a source's team name fits a PandaScore opponent (its name or acronym): 2 the same, 1 close, 0 not at all. */
export const closeness = (opponent, name) =>
  Math.max(...[opponent?.name, opponent?.acronym].map((own) => (plain(own) && plain(own) === plain(name) ? 2 : sameTeam(own, name) ? 1 : 0)));

/** The games of a match that are over and have what identifies them. */
export const gamesToFind = (match) => (match.games || []).filter((g) => g.status === "finished" && !g.forfeit && g.length > 0 && g.winner?.id && g.begin_at);

/**
 * others: the source's games, [{ id, start (s), seconds, teams: [name, name] }]. Returns Map(position -> id).
 * slack: how far apart the two starts may be (s); PandaScore's is the broadcast's, some sources have the scheduled one.
 */
export function findGames(match, others, slack = 45 * 60) {
  const names = (match.opponents || []).flatMap(({ opponent }) => [opponent?.name, opponent?.acronym]);
  const candidates = [];
  for (const game of gamesToFind(match)) {
    const start = Date.parse(game.begin_at) / 1000;
    for (const other of others)
      if (Math.abs(other.seconds - game.length) <= LENGTH_SLACK_S && Math.abs(other.start - start) <= slack)
        candidates.push({
          position: game.position,
          id: other.id,
          teams: other.teams.map(plain).sort().join("|"),
          named: names.some((name) => other.teams.some((team) => sameTeam(name, team))),
          off: Math.abs(other.seconds - game.length) * 100_000 + Math.abs(other.start - start),
        });
  }
  const known = new Set(candidates.filter((c) => c.named).map((c) => c.teams));
  const found = new Map();
  for (const c of candidates.filter((c) => c.named || known.has(c.teams)).sort((a, b) => a.off - b.off))
    if (!found.has(c.position) && ![...found.values()].includes(c.id)) found.set(c.position, c.id);
  return found;
}
