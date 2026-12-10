// True when a match involves Brazilian teams or players: a team name or location containing
// "BR", or (once rosters are loaded) a Brazilian player. Used by the "Brazilians only" filter
// and the "(Partida Nacional)" label on match cards.
export function hasBrazilianConnection(match) {
  if (!match) return false;

  for (const team of match.opponents || []) {
    const teamName = team.opponent?.name || "";
    const location = team.opponent?.location || "";
    if (teamName.toLowerCase().includes("br") || location.toLowerCase().includes("br")) {
      return true;
    }
  }

  for (const roster of match.rosters || []) {
    for (const player of roster.players || []) {
      const nationality = player.nationality || "";
      const playerName = player.name || "";
      if (nationality.toLowerCase().includes("br") || playerName.toLowerCase().includes("br")) {
        return true;
      }
    }
  }

  return false;
}
