// True when a match involves Brazilian teams or players. Used by the "Brazilians only" filter and
// the "(Partida Nacional)" label on match cards.
//
// The server flags matches (match.brazilian, from server/live/brazil.js: every team with a
// Brazilian player or a Brazilian location, from PandaScore). The other checks cover matches that
// didn't come through the server's lists, and players found later in the loaded rosters.
// rosters is optional; anything that isn't a list is ignored (Array.filter, for one, passes the index
// as the second argument).
export function hasBrazilianConnection(match, rosters = match?.rosters) {
  if (!match) return false;
  if (!Array.isArray(rosters)) rosters = [];
  if (match.brazilian) return true;

  for (const team of match.opponents || []) {
    if (String(team.opponent?.location || "").toUpperCase() === "BR") return true;
    if (team.type === "Player" && String(team.opponent?.nationality || "").toUpperCase() === "BR") return true;
  }

  for (const roster of rosters) {
    for (const player of roster?.players || []) {
      if (String(player.nationality || "").toUpperCase() === "BR") return true;
    }
  }

  return false;
}
