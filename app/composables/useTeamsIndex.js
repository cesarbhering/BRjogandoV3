// The Brazilian teams (/api/teams), loaded once per page: the list (components/teams/Directory.vue) and the page that
// decides whether a game has teams (pages/times/[slug].vue) share it, so the options must be the same.
const load = () => $fetch("/api/teams");
export const useTeamsIndex = () => useAsyncData("teams-index", load, { default: () => ({ teams: [] }) });
