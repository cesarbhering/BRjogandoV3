// A team by its address, /times/<game>/<team>: GET /api/teams/<game>/<team>. See server/live/teamPage.js.
import { teamPathKey } from "#shared/utils/teams";
import { teamPage } from "../../../live/teamPage";

export default defineEventHandler((event) => {
  const game = String(getRouterParam(event, "game") || "");
  const team = String(getRouterParam(event, "team") || "");
  if (!/^[a-z0-9-]{1,40}$/.test(game) || !/^[\w.-]{1,120}$/.test(team)) throw createError({ statusCode: 404, statusMessage: "Team not found" });
  return teamPage(event, teamPathKey(game, team));
});
