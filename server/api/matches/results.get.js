// How matches mentioned in the chat ended, for the ones no longer in the visitor's lists
// (app/composables/useMentionedMatches.js): GET /api/matches/results?ids=1,2,3 -> { matches: [...] }
//
// From the live lists and the archive, never PandaScore; an unknown id is simply left out.
import { getArchivedMatch } from "../../live/archive";
import { getMatch } from "../../live/matches";
import { slim } from "../../live/slim";
import { parseId } from "../../match-posts";

const MAX_IDS = 50;

export default defineEventHandler((event) => {
  const ids = String(getQuery(event).ids || "").split(",", MAX_IDS).map(parseId).filter(Boolean);
  const matches = [...new Set(ids)].map((id) => getMatch(id) || getArchivedMatch(id)).filter(Boolean).map(slim);
  setHeader(event, "cache-control", "public, max-age=30");
  return { matches };
});
