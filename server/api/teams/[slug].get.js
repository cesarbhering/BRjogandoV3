// One team, for its page (/times/<slug>, pages/times/[slug].vue):
// GET /api/teams/<slug> -> { team, players, running, upcoming, past, ranking, valveSquad, news, indexable }
//
// team.slug is the team's address now: the page redirects there when it was asked by an older one. players is
// null while the squad isn't known. From memory and SQLite; PandaScore at most twice per team every 12 hours
// (server/live/teams.js).
import { getEnded, getList } from "../../live/matches";
import { findTeam, playsIn, resultsOf } from "../../live/teams";
import { rankOf, standingOf } from "../../live/csRanking";
import { slim } from "../../live/slim";
import { getNews } from "../../news/feed";

const UPCOMING_MAX = 20;
const NEWS_MAX = 4;

// Headlines with the team's name, as a word and spelled as the team does ("LOUD", not "loud"). Names of one
// or two letters would match anything.
function newsAbout(name) {
  if (name.length < 3) return [];
  const word = new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u");
  return getNews()
    .filter((article) => typeof article.title === "string" && word.test(article.title))
    .slice(0, NEWS_MAX)
    .map(({ id, link, title, date, source }) => ({ id, link, title, date, source: source?.name || null }));
}

// Whether the squad shown is the one in Valve's file (server/live/csSquads.js), to credit it.
const isValveSquad = (team, players) => {
  const row = players?.length ? standingOf({ name: team.name, players: players.map((p) => p.name) }) : null;
  return !!row && players.every((p) => row.players.includes(p.name));
};

export default defineEventHandler(async (event) => {
  const slug = String(getRouterParam(event, "slug") || "");
  const found = /^[\w.-]{1,120}$/.test(slug) ? await findTeam(slug) : null;
  if (!found) throw createError({ statusCode: 404, statusMessage: "Team not found" });

  const { players, resultIds, loadedAt, lastMatchAt, ...team } = found;
  const isTheirs = playsIn(found);
  const running = getList("running").filter(isTheirs).map(slim);
  const upcoming = getList("upcoming").filter(isTheirs).slice(0, UPCOMING_MAX).map(slim);
  const past = resultsOf(found, getEnded()).map(slim);

  const isCs = team.videogame.slug === "cs-go";

  setHeader(event, "cache-control", "public, max-age=30");
  return {
    team,
    players,
    running,
    upcoming,
    past,
    ranking: isCs ? rankOf({ name: team.name, players: players?.map((p) => p.name) }) : null,
    valveSquad: isCs && isValveSquad(team, players),
    news: newsAbout(team.name),
    // Like match pages: Brazilian teams with something to show are indexed, the rest stays out of search.
    indexable: team.brazilian && !!(running.length || upcoming.length || past.length),
  };
});
