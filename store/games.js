import { defineStore } from "pinia";

export const useGamesStore = defineStore("games-store", {
  state: () => {
    return {
      upcomingMatches: [],
      runningMatches: [],
      pastMatches: [],
      // Matches opened by link (?match=<id>) that are in none of the lists above.
      linkedMatches: [],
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

    fetchGameRosters(matchDetails, matchOccurrence) {
      const videoGameId = matchDetails.videogame.id
      const opponentOneId = matchDetails.opponents[0].opponent.id
      const opponentTwoId = matchDetails.opponents[1].opponent.id
      fetch(`/.netlify/functions/fetchGameRosters?videoGameId=${videoGameId}&opponentOneId=${opponentOneId}&opponentTwoId=${opponentTwoId}`)
        .then((res) => res.json())
        .then((res) => {
          const match = this[`${matchOccurrence}Matches`].find(
            (match) => match.id === matchDetails.id
          );
          if (!match) return;
          // rosters[i] belongs to opponents[i]: match by team id, never by the order the API returned.
          const teams = Array.isArray(res.data) ? res.data : [];
          const rosters = [opponentOneId, opponentTwoId].map(
            (id) => teams.find((team) => team.id === id) || null
          );
          Object.assign(match, { rosters });
        });
    },

    // Store Liquipedia links in match data (similar to rosters)
    async storeLiquipediaLinks(matchDetails, matchOccurrence, links) {
      const match = this[`${matchOccurrence}Matches`].find(
        (match) => match.id === matchDetails.id
      );
      if (match) {
        Object.assign(match, { liquipediaLinks: links });
      }
    },


  },
});
