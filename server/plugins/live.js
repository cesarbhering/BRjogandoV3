// Starts the jobs that keep the match lists fresh (server/live/matches.js), the live streams' viewer
// counts (server/live/viewers.js), the Counter-Strike ranking (server/live/csRanking.js) the fighting games (fighting.js)
// matches game by game (gameDetails.js) and surf (server/surf/surf.js).
import { startLiveJobs, stopLiveJobs } from "../live/matches";
import { startViewerJob, stopViewerJob } from "../live/viewers";
import { startFightingJobs, stopFightingJobs } from "../live/fighting";
import { startRankingJob, stopRankingJob } from "../live/csRanking";
import { startGameDetailsJob, stopGameDetailsJob } from "../live/gameDetails";
import { fillTeamsFromArchive, seedBrazilianTeams } from "../live/teams";
import { ensureBrazilianIds } from "../live/brazil";
import { startSurfJob, stopSurfJob } from "../surf/surf";

export default defineNitroPlugin((nitroApp) => {
  // In development Nitro reloads this plugin with a fresh module, which can't see the old module's
  // timers; the stop function on globalThis can.
  globalThis.__brjogandoStopLive?.();
  startLiveJobs();
  startViewerJob();
  startRankingJob();
  startFightingJobs();
  startGameDetailsJob();
  startSurfJob();
  fillTeamsFromArchive();
  // In the background, a minute in: the match lists come first.
  const seed = setTimeout(() => ensureBrazilianIds().then(seedBrazilianTeams), 60_000);
  seed.unref?.();
  const stop = () => {
    clearTimeout(seed);
    stopLiveJobs();
    stopViewerJob();
    stopRankingJob();
    stopFightingJobs();
    stopGameDetailsJob();
    stopSurfJob();
  };
  globalThis.__brjogandoStopLive = stop;
  nitroApp.hooks.hook("close", stop);
});
