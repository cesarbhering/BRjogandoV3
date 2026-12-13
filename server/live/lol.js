// League of Legends, game by game, from Leaguepedia (lol.fandom.com, free, no key; CC BY-SA 3.0). One of the sources of
// server/live/gameDetails.js. One request per match: the games around then with exactly our lengths, and their players.
//
// People fill Leaguepedia in, usually within hours, so a match is tried again over some days. It can be asked by date, so
// matches of any age work. Champion names and pictures come from Riot's Data Dragon (static files, no key).
import { findGames } from "./gameMatch";
import { lengthsToAsk, toCandidate, toLolDetails } from "./lolMatch";
import { readJson, writeJson } from "./store";

const HOUR = 60 * 60 * 1000;
const CHAMPIONS_FILE = "lol-champions.json";
const CHAMPIONS_MS = 7 * 24 * HOUR;
const DDRAGON = "https://ddragon.leagueoflegends.com";
const START_SLACK_S = 3 * 60 * 60; // some rows have the series' scheduled time

const GAME_FIELDS = [
  "GameId=id", "Team1=team1", "Team2=team2", "WinTeam=winner", "DateTime_UTC=at", "Gamelength=length", "OverviewPage=page",
  ...[1, 2].flatMap((n) => [`Team${n}Kills=kills${n}`, `Team${n}Gold=gold${n}`, `Team${n}Towers=towers${n}`, `Team${n}Dragons=dragons${n}`, `Team${n}Barons=barons${n}`, `Team${n}Bans=bans${n}`]),
].map((field) => `SG.${field}`).join(",");
const PLAYER_FIELDS = ["Name=name", "Champion=champion", "Kills=kills", "Deaths=deaths", "Assists=assists", "Gold=gold", "CS=cs", "Role_Number=role", "Side=side"].map((field) => `SP.${field}`).join(",");

const timestamp = (ms) => new Date(ms).toISOString().slice(0, 19).replace("T", " ");

// ---- Champions -----------------------------------------------------------------------------------

let champions = null; // { at, byName: { <name without punctuation>: { name, image } } }
const nameKey = (name) => String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");

async function loadChampions() {
  champions ||= readJson(CHAMPIONS_FILE);
  if (champions && Date.now() - champions.at < CHAMPIONS_MS) return;
  const get = async (path) => {
    const response = await fetch(`${DDRAGON}${path}`, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`Data Dragon HTTP ${response.status}`);
    return response.json();
  };
  try {
    const [version] = await get("/api/versions.json");
    const { data } = await get(`/cdn/${version}/data/en_US/champion.json`);
    const byName = Object.fromEntries(Object.values(data).map((c) => [nameKey(c.name), { name: c.name, image: `${DDRAGON}/cdn/${version}/img/champion/${c.id}.png` }]));
    champions = { at: Date.now(), byName };
    writeJson(CHAMPIONS_FILE, champions);
  } catch (error) {
    console.warn(`[lol] ${error.message}`); // names without pictures, or the old list
  }
}

// ---- The source ------------------------------------------------------------------------------------

export const lol = {
  slug: "league-of-legends",
  credit: { name: "Leaguepedia", url: "https://lol.fandom.com/wiki/", license: { name: "CC BY-SA 3.0", url: "https://creativecommons.org/licenses/by-sa/3.0/" } },
  oldestMs: Infinity,
  retryMs: [0, HOUR / 2, 2 * HOUR, 8 * HOUR, 24 * HOUR, 48 * HOUR],

  async find(match, games) {
    await loadChampions();
    const starts = games.map((g) => Date.parse(g.begin_at));
    const from = timestamp(Math.min(...starts) - START_SLACK_S * 1000);
    const to = timestamp(Math.max(...starts) + START_SLACK_S * 1000);
    const lengths = lengthsToAsk(games).map((length) => `"${length}"`).join(",");
    // One row per player, each with its game's fields.
    const rows = await leaguepedia({
      tables: "ScoreboardGames=SG,ScoreboardPlayers=SP",
      join_on: "SG.GameId=SP.GameId",
      fields: `${GAME_FIELDS},${PLAYER_FIELDS}`,
      where: `SG.DateTime_UTC >= "${from}" AND SG.DateTime_UTC <= "${to}" AND SG.Gamelength IN (${lengths})`,
    });
    const played = [...new Map(rows.map((row) => [row.id, row])).values()];
    const ids = findGames(match, played.map(toCandidate), START_SLACK_S);
    const found = new Map();
    for (const game of games) {
      const id = ids.get(game.position);
      const details = id && toLolDetails(played.find((r) => r.id === id), rows.filter((r) => r.id === id), game, match);
      if (details) found.set(game.position, details);
    }
    return found;
  },

  isComplete: () => true,

  icon(name) {
    champions ||= readJson(CHAMPIONS_FILE);
    return champions?.byName[nameKey(name)] || { name, image: null };
  },
};
