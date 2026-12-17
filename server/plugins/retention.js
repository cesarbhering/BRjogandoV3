// Deletes the security records (IP address, User-Agent, browser, OS, device) of chat messages and
// X posts once they are RETENTION_MONTHS old, as the privacy policy says (app/pages/institutional/privacy.vue).
// The messages and posts themselves stay; only who-sent-it data is removed. Old predictions go whole.
import { openChatDb } from "../chat/db";
import { forgetOldPicks } from "../predictions/store.js";

const RETENTION_MONTHS = 12;
const RUN_EVERY_MS = 6 * 60 * 60 * 1000;

export default defineNitroPlugin(() => {
  const db = openChatDb(useRuntimeConfig().chatDbPath);

  function purge() {
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - RETENTION_MONTHS);
    const before = cutoff.getTime();
    const clear = "ip = NULL, user_agent = NULL, browser = NULL, os = NULL, device = NULL";
    const messages = db
      .prepare(`UPDATE messages SET ${clear} WHERE created_at < ? AND (ip IS NOT NULL OR user_agent IS NOT NULL)`)
      .run(before).changes;
    const posts = db
      .prepare(`UPDATE match_posts SET ${clear} WHERE created_at < ? AND (ip IS NOT NULL OR user_agent IS NOT NULL)`)
      .run(before).changes;
    const picks = forgetOldPicks(db);
    if (picks) console.info(`[retention] deleted ${picks} old predictions`);
    if (messages || posts) console.info(`[retention] cleared security records of ${messages} messages and ${posts} posts`);
  }

  try {
    purge();
  } catch (error) {
    console.error("[retention] cleanup failed", error);
  }
  const timer = setInterval(() => {
    try {
      purge();
    } catch (error) {
      console.error("[retention] cleanup failed", error);
    }
  }, RUN_EVERY_MS);
  timer.unref?.();
});
