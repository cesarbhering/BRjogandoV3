// A match's predictions, as this visitor may see them (server/predictions/store.js):
// GET /api/predictions/<match id>, x-prediction-key: the browser's key, when it has one
// Never asks PandaScore.
import { isOpenForPicks } from "#shared/utils/predictions";
import { openChatDb } from "../../chat/db";
import { getMatch } from "../../live/matches";
import { parseId } from "../../match-posts";
import { viewPicks, voterOf } from "../../predictions/store.js";

export default defineEventHandler((event) => {
  const id = parseId(getRouterParam(event, "id"));
  if (!id) throw createError({ statusCode: 400, statusMessage: "Invalid match id" });
  setHeader(event, "cache-control", "no-store");
  const db = openChatDb(useRuntimeConfig(event).chatDbPath);
  return viewPicks(db, id, voterOf(getHeader(event, "x-prediction-key")), isOpenForPicks(getMatch(id)));
});
