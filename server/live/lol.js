// League of Legends, game by game, from Leaguepedia (lol.fandom.com, free, no key; CC BY-SA 3.0). One of the sources of
// server/live/gameDetails.js. One request per match: the games around then with exactly our lengths, and their players.
//
// People fill Leaguepedia in, usually within hours, so a match is tried again over some days. It can be asked by date, so
// matches of any age work. Champion names and pictures come from Riot's Data Dragon (static files, no key).
//
// The game being played comes from LoL Esports (lolesports.com's own API and feed, undocumented; the owner's choice,
// 2026-12-15): once a minute while a LoL match is live, its event, then the game's newest frame. Kept in memory only.
import { lolesports, lolFeed } from "../utils/lolesports";
import { addReading } from "./dotaMatch";
import { findGames } from "./gameMatch";
import { lengthsToAsk, toCandidate, toLolDetails } from "./lolMatch";
import { feedTime, findLiveEvent, toLolLiveGame } from "./lolLiveMatch";
import { getList } from "./matches";
import { readJson, writeJson } from "./store";

const HOUR = 60 * 60 * 1000;
const CHAMPIONS_FILE = "lol-champions-2.json"; // -2: with the champions' ids too, as the live feed names them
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

let champions = null; // { at, byName: { <name or id, without punctuation>: { name, image } } } ("Wukong" and "MonkeyKing")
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
    const byName = Object.fromEntries(
      Object.values(data).flatMap((c) => {
        const icon = { name: c.name, image: `${DDRAGON}/cdn/${version}/img/champion/${c.id}.png` };
        return [[nameKey(c.id), icon], [nameKey(c.name), icon]];
      })
    );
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

  live: (matchId) => liveGame(matchId),
};

// ---- The games being played -----------------------------------------------------------------------

const LIVE_MS = 60 * 1000;
const LIVE_STALE_MS = 4 * 60 * 1000;
const DETAILS_MS = 60 * 1000; // a match's games (which one is being played) are asked again after this
const LIVE_CREDIT = { name: "LoL Esports", url: "https://lolesports.com" };

const liveGames = new Map(); // PandaScore match id -> the live game, with gold: { start, values }
const events = new Map(); // PandaScore match id -> { id, details, at }: its LoL Esports event
const starts = new Map(); // LoL Esports game id -> ms of its first frame
const STARTS_MAX = 100;

function liveGame(matchId) {
  const game = liveGames.get(matchId);
  return game && Date.now() - game.at < LIVE_STALE_MS ? game : null;
}

async function startOf(gameId) {
  if (!starts.has(gameId)) {
    const first = (await lolFeed(gameId))?.frames?.[0]?.rfc460Timestamp;
    if (!first) return null;
    starts.set(gameId, Date.parse(first));
    if (starts.size > STARTS_MAX) starts.delete(starts.keys().next().value);
  }
  return starts.get(gameId);
}

async function readLive() {
  const matches = getList("running").filter((m) => m.videogame?.slug === "league-of-legends");
  for (const id of [...liveGames.keys(), ...events.keys()]) {
    if (matches.some((m) => m.id === id)) continue;
    liveGames.delete(id);
    events.delete(id);
  }
  if (!matches.some((m) => (m.games || []).some((g) => g.status === "running"))) return;
  try {
    await loadChampions();
    const live = (await lolesports("getLive"))?.data?.schedule?.events || [];
    for (const match of matches) {
      const event = findLiveEvent(match, live);
      if (!event) continue;
      try {
        let known = events.get(match.id);
        if (known?.id !== event.id || Date.now() - known.at >= DETAILS_MS) {
          known = { id: event.id, details: (await lolesports("getEventDetails", { id: event.id }))?.data?.event, at: Date.now() };
          events.set(match.id, known);
        }
        const playing = (known.details?.match?.games || []).find((g) => g.state === "inProgress");
        if (!playing) continue;
        const now = Date.now();
        const window = await lolFeed(playing.id, feedTime(now));
        const game = toLolLiveGame(match, known.details, window, await startOf(playing.id), now);
        if (!game) continue;
        const before = liveGames.get(match.id);
        const gold = addReading(before?.sourceId === game.sourceId ? before.gold : null, game.seconds, game.lead);
        liveGames.set(match.id, { ...game, gold, credit: LIVE_CREDIT });
      } catch (error) {
        console.warn(`[lol] live match ${match.id}: ${error.message}`); // the others still count
      }
    }
  } catch (error) {
    console.warn(`[lol] live games: ${error.message}`); // the last reading stays until it's stale
  }
}

let timer = null;

export function startLiveLolJob() {
  stopLiveLolJob();
  const loop = async () => {
    await readLive();
    timer = setTimeout(loop, LIVE_MS);
    timer.unref?.();
  };
  timer = setTimeout(loop, 15_000);
  timer.unref?.();
}

export function stopLiveLolJob() {
  clearTimeout(timer);
}
