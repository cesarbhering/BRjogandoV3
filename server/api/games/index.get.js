// The featured games with how many matches each has live and coming up, for the games page (/jogos):
// GET /api/games -> { games: [{ slug, page, name, live, upcoming }] }. From memory, no PandaScore call.
import { FEATURED_GAMES } from "#shared/utils/games";
import { getList } from "../../live/matches";

export default defineEventHandler((event) => {
  const count = (occurrence, slug) => getList(occurrence).filter((m) => m.videogame?.slug === slug).length;
  setHeader(event, "cache-control", "public, max-age=30");
  return {
    games: FEATURED_GAMES.map(({ slug, page, name }) => ({ slug, page, name, live: count("running", slug), upcoming: count("upcoming", slug) })),
  };
});
