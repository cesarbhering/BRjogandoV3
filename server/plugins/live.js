// Starts the jobs that keep the match lists fresh (server/live/matches.js) and the live streams'
// viewer counts (server/live/viewers.js).
import { startLiveJobs, stopLiveJobs } from "../live/matches";
import { startViewerJob, stopViewerJob } from "../live/viewers";

export default defineNitroPlugin((nitroApp) => {
  // In development Nitro reloads this plugin with a fresh module, which can't see the old module's
  // timers; the stop function on globalThis can.
  globalThis.__brjogandoStopLive?.();
  startLiveJobs();
  startViewerJob();
  const stop = () => {
    stopLiveJobs();
    stopViewerJob();
  };
  globalThis.__brjogandoStopLive = stop;
  nitroApp.hooks.hook("close", stop);
});
