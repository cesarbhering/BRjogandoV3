import { defineStore } from "pinia";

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
    };
  },
  actions: {
    fetchRunningMatches() {
      fetch(
        "/.netlify/functions/fetchPandaScoreMatches?matchOccurrence=running"
      )
        .then((res) => res.json())
        .then((res) => {
          this.runningMatches = res.data;
        })
        .catch((error) => console.error("Could not load running matches", error))
        .finally(() => {
          this.loaded.running = true;
        });
    },

    fetchUpcomingMatches() {
      fetch(
        "/.netlify/functions/fetchPandaScoreMatches?matchOccurrence=upcoming"
      )
        .then((res) => res.json())
        .then((res) => {
          this.upcomingMatches = res.data;
        })
        .catch((error) => console.error("Could not load upcoming matches", error))
        .finally(() => {
          this.loaded.upcoming = true;
        });
    },

    fetchPastMatches() {
      fetch("/.netlify/functions/fetchPandaScoreMatches?matchOccurrence=past")
        .then((res) => res.json())
        .then((res) => {
          this.pastMatches = res.data;
        })
        .catch((error) => console.error("Could not load past matches", error))
        .finally(() => {
          this.loaded.past = true;
        });
    },

    // Loads one match by id for a link to its modal. Resolves to the match, or null if it does not exist.
    async fetchMatch(matchId) {
      try {
        const res = await fetch(`/.netlify/functions/fetchPandaScoreMatches?matchId=${matchId}`);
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
      const videoGameId = matchDetails.videogame.id;
      const opponentIds = [matchDetails.opponents[0].opponent.id, matchDetails.opponents[1].opponent.id];
      let teams = [];
      try {
        const res = await fetch(
          `/.netlify/functions/fetchGameRosters?videoGameId=${videoGameId}&opponentOneId=${opponentIds[0]}&opponentTwoId=${opponentIds[1]}`
        );
        const body = await res.json();
        teams = Array.isArray(body.data) ? body.data : [];
      } catch (error) {
        console.error("Could not load rosters", matchId, error);
      }
      // rosters[i] belongs to opponents[i]: match by team id, never by the order the API returned.
      this.rosters[matchId] = opponentIds.map((id) => teams.find((team) => team.id === id) || null);
    },

  },
});
