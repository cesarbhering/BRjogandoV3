// Game helpers for the app. The featured games themselves (FEATURED_GAMES, findGame, gamePagePath…)
// live in shared/utils/games.js, since the server needs them too.
import { findGame } from "#shared/utils/games";

export const gameImage = (slug) => `/images/home/games/${slug}.webp`;

// Big artwork behind a match (the modal's scoreboard, the featured live match): the featured games'
// images, plus a few others we have art for (public/images/games/). null when there is none.
const EXTRA_ART = {
  "kog": "/images/games/kog.webp",
  "aov": "/images/games/aov.webp", // our slug: PandaScore files it under kog (server/live/game.js)
  "starcraft-2": "/images/games/starcraft-2.webp",
  "starcraft-brood-war": "/images/games/starcraft-brood-war.webp",
  "cod-mw": "/images/games/cod-mw.webp",
  "fifa": "/images/games/fifa.webp",
  "pubg": "/images/games/pubg.webp",
  "mlbb": "/images/games/mlbb.webp",
  "lol-wild-rift": "/images/games/lol-wild-rift.webp",
};
export const gameArt = (videogame) =>
  EXTRA_ART[videogame?.slug] || (findGame(videogame?.slug) ? gameImage(videogame.slug) : null);

// Color of the bar that identifies a match's game on cards. Other games get a neutral gray.
export const gameColor = (videogame) => findGame(videogame?.slug)?.color || "var(--brj-fog)";

// Where the game filter scrolls to: the live list when the game has live matches, the upcoming list otherwise.
export const gameSectionHash = (slug, liveMatches = []) =>
  liveMatches.some((match) => match.videogame?.slug === slug) ? "#partidas-ao-vivo" : "#proximas-partidas";
