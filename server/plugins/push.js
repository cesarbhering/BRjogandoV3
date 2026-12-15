// Notifications of the phone app (server/push/). Without NUXT_FIREBASE_SERVICE_ACCOUNT nothing is sent: in
// development they're written to the log instead; in production the job doesn't run.
import { openChatDb } from "../chat/db";
import { getList, getEnded } from "../live/matches";
import { createDispatcher } from "../push/dispatch.js";
import { getSender } from "../push/sender.js";
import { cleanUp } from "../push/store.js";

const EVERY_MS = 15_000;
const CLEAN_EVERY_MS = 6 * 60 * 60 * 1000;

export default defineNitroPlugin((nitroApp) => {
  globalThis.__brjogandoStopPush?.(); // a development reload can't see the old timers (see plugins/live.js)
  const config = useRuntimeConfig();
  const db = openChatDb(config.chatDbPath);

  const clean = () => {
    try {
      const gone = cleanUp(db);
      if (gone) console.info(`[push] forgot ${gone} devices not seen for months`);
    } catch (error) {
      console.error("[push] cleanup failed", error);
    }
  };
  clean();
  const timers = [setInterval(clean, CLEAN_EVERY_MS)];

  const send = getSender(config);
  if (send) {
    const lists = () => ({ upcoming: getList("upcoming"), running: getList("running"), ended: getEnded() });
    timers.push(setInterval(createDispatcher({ db, send, lists }), EVERY_MS));
  }
  for (const timer of timers) timer.unref?.();
  const stop = () => timers.forEach(clearInterval);
  globalThis.__brjogandoStopPush = stop;
  nitroApp.hooks.hook("close", stop);
});
