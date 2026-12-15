// A team by PandaScore's slug, the older addresses (/times/<slug>): GET /api/teams/<slug>. The page redirects to
// the team's address now (team.path). See server/live/teamPage.js.
import { teamPage } from "../../live/teamPage";

export default defineEventHandler((event) => {
  const slug = String(getRouterParam(event, "slug") || "");
  if (!/^[\w.-]{1,120}$/.test(slug)) throw createError({ statusCode: 404, statusMessage: "Team not found" });
  return teamPage(event, slug);
});
