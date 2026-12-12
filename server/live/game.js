// PandaScore files Arena of Valor under "King of Glory" (slug kog, which is Honor of Kings): two different
// games, and only the league tells them apart. Matches of these leagues are served as Arena of Valor, with
// a slug of our own (aov), so names, art and links are right everywhere.
//
// Applied when a match is served (like the Brazilian flag), never to what we store: the lists on disk and
// the archive keep what PandaScore sent, and a league added here fixes its old matches too.
// The videogame id stays PandaScore's: rosters are asked with it.
const AOV_LEAGUES = new Set([
  5168, // Arena of Valor International Championship
  5371, // RoV Pro League (Thailand)
  5372, // Arena of Glory (Vietnam)
  5376, // Garena Challenger Series (Taiwan)
  5536, // Arena of Valor Premier League
]);
// Leagues PandaScore may add later.
const AOV_NAME = /arena of valor|arena of glory|\brov\b/i;

export function withGame(match) {
  if (match?.videogame?.slug !== "kog") return match;
  if (!AOV_LEAGUES.has(match.league?.id) && !AOV_NAME.test(match.league?.name || "")) return match;
  return { ...match, videogame: { ...match.videogame, name: "Arena of Valor", slug: "aov" } };
}
