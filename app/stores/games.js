import { defineStore } from "pinia";

// Pages showing the lists that asked for live updates, and how to stop them (startLiveUpdates).
let liveUsers = 0;
let stopLive = null;

export const useGamesStore = defineStore("games-store", {
  state: () => {
    return {
      upcomingMatches: [],
      runningMatches: [],
      pastMatches: [],
      // Matches opened by link (?match=<id>) that are in none of the lists above.
      linkedMatches: [],
      // Per match id, kept apart from the match objects: a match opened by link is first a copy
      // from linkedMatches and then the copy in its list, and both must see what was loaded.
      // rosters[id] is [rosterOfOpponent0, rosterOfOpponent1] (null when a team has none).
      rosters: {},
      // True once each list's request has finished (even if it failed), so the page
      // can tell "still loading" from "nothing to show".
      loaded: { running: false, upcoming: false, past: false },
      // Version of each list from /api/matches, sent back so an unchanged list isn't downloaded again.
      versions: { running: 0, upcoming: 0, past: 0 },
    };
  },
  getters: {
    // Both lists came whole from our server. loaded isn't enough: it's also true for the server's partial
    // upcoming list (version 0) and after a failed request.
    hasFullLists: (state) => !!state.versions.running && !!state.versions.upcoming,
  },
  actions: {
    // Loads one list from our server (server/live/matches.js keeps them fresh from PandaScore).
    // With the version we already have, the server answers { unchanged: true } and nothing moves.
    async fetchList(occurrence) {
      const key = `${occurrence}Matches`;
      try {
        const res = await fetch(`/api/matches?occurrence=${occurrence}&v=${this.versions[occurrence] || 0}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = await res.json();
        if (!body.unchanged) {
          this[key] = body.data;
          this.versions[occurrence] = body.version;
        }
      } catch (error) {
        console.error(`Could not load ${occurrence} matches`, error);
      } finally {
        this.loaded[occurrence] = true;
      }
    },

    // The lists for the server's render of the home page, so its HTML has the matches (crawlers,
    // AI agents and the first paint don't wait for JavaScript). Pinia hands this state to the browser.
    //
    // The upcoming list is about 1.5 KB per match and 200+ matches; only the first ones (those the page
    // shows first, from pickUpcoming) go in the page. Its version stays 0, so the browser's first
    // fetch (fetchAll) downloads the whole list.
    async loadForServer(pickUpcoming) {
      const get = (occurrence) => $fetch("/api/matches", { query: { occurrence } }).catch(() => null);
      const [running, upcoming, past] = await Promise.all([get("running"), get("upcoming"), get("past")]);
      if (running?.data) {
        this.runningMatches = running.data;
        this.versions.running = running.version;
      }
      if (past?.data) {
        this.pastMatches = past.data;
        this.versions.past = past.version;
      }
      if (upcoming?.data) this.upcomingMatches = pickUpcoming(upcoming.data);
      // A list that failed stays "loading" on the server; the browser fetches it again.
      this.loaded = { running: !!running?.data, upcoming: !!upcoming?.data, past: !!past?.data };
    },

    // The browser's first load (or a refresh after the server's partial lists): versioned, so lists
    // the server already sent in full come back as { unchanged: true }.
    fetchAll() {
      return Promise.all([this.fetchList("running"), this.fetchList("upcoming"), this.fetchList("past")]);
    },

    fetchRunningMatches() {
      return this.fetchList("running");
    },

    fetchUpcomingMatches() {
      return this.fetchList("upcoming");
    },

    fetchPastMatches() {
      return this.fetchList("past");
    },

    // Keeps the lists current while a page that shows them is open: scores, matches going live and
    // results arrive without a reload. Asks our server only (versioned, so usually a tiny answer),
    // and pauses while the tab is hidden. Returns a function that stops it; pages can nest calls.
    startLiveUpdates() {
      liveUsers++;
      if (liveUsers === 1 && import.meta.client) {
        const every = { running: 20_000, upcoming: 60_000, past: 60_000 };
        const last = { running: Date.now(), upcoming: Date.now(), past: Date.now() };
        const tick = (force = false) => {
          if (document.hidden) return;
          for (const occurrence of Object.keys(every)) {
            if (force || Date.now() - last[occurrence] >= every[occurrence]) {
              last[occurrence] = Date.now();
              this.fetchList(occurrence);
            }
          }
        };
        const onVisible = () => !document.hidden && tick(true);
        const timer = setInterval(tick, 5_000);
        document.addEventListener("visibilitychange", onVisible);
        stopLive = () => {
          clearInterval(timer);
          document.removeEventListener("visibilitychange", onVisible);
        };
      }
      let stopped = false;
      return () => {
        if (stopped) return;
        stopped = true;
        liveUsers--;
        if (liveUsers === 0) stopLive?.();
      };
    },

    // Loads one match by id for a link to its modal. Resolves to the match, or null if it does not exist.
    async fetchMatch(matchId) {
      try {
        const res = await fetch(`/api/matches/${matchId}`);
        if (!res.ok) return null;
        const { data } = await res.json();
        if (!data?.id) return null;
        if (!this.linkedMatches.some((m) => m.id === data.id)) this.linkedMatches.push(data);
        return data;
      } catch (error) {
        console.error("Could not load match", matchId, error);
        return null;
      }
    },

    // Loads both teams' players once per match. A failed request counts as "no players",
    // so the modal never keeps spinning.
    async fetchGameRosters(matchDetails) {
      const matchId = matchDetails.id;
      if (this.rosters[matchId]) return;
      // An archived match carries the lineups it was played with (server/live/archive.js); today's
      // rosters could have changed since.
      if (Array.isArray(matchDetails.lineups)) {
        this.rosters[matchId] = matchDetails.lineups;
        return;
      }
      const videoGameId = matchDetails.videogame.id;
      const opponentIds = [matchDetails.opponents[0].opponent.id, matchDetails.opponents[1].opponent.id];
      let teams = [];
      try {
        const res = await fetch(`/api/rosters?videogame=${videoGameId}&a=${opponentIds[0]}&b=${opponentIds[1]}`);
        const body = await res.json();
        teams = Array.isArray(body.data) ? body.data : [];
      } catch (error) {
        console.error("Could not load rosters", matchId, error);
      }
      // rosters[i] belongs to opponents[i]: match by team id, never by the order the API returned.
      this.rosters[matchId] = opponentIds.map((id) => teams.find((team) => team?.id === id) || null);
    },

  },
});
