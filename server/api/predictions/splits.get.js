// How predictions are split, for the cards of live and upcoming matches (app/composables/usePickSplits.js):
// GET /api/predictions/splits -> { splits: { <match id>: { <opponent id>: n } } }
// Only matches with enough picks (PUBLIC_OVER). Counted at most every 15 s.
import { openChatDb } from "../../chat/db";
import { getList } from "../../live/matches";
import { publicSplits } from "../../predictions/store.js";

const CACHE_MS = 15_000;
let cache = { at: 0, splits: {} };

export default defineEventHandler((event) => {
  if (Date.now() - cache.at >= CACHE_MS) {
    const ids = [...getList("running"), ...getList("upcoming")].map((match) => match.id);
    cache = { at: Date.now(), splits: publicSplits(openChatDb(useRuntimeConfig(event).chatDbPath), ids) };
  }
  setHeader(event, "cache-control", "public, max-age=15");
  return { splits: cache.splits };
});
