// Starts the jobs that keep the match lists fresh (server/live/matches.js).
import { startLiveJobs, stopLiveJobs } from "../live/matches";

export default defineNitroPlugin((nitroApp) => {
  // In development Nitro reloads this plugin with a fresh module, which can't see the old module's
  // timers; the stop function on globalThis can.
  globalThis.__brjogandoStopLive?.();
  startLiveJobs();
  globalThis.__brjogandoStopLive = stopLiveJobs;
  nitroApp.hooks.hook("close", stopLiveJobs);
});
