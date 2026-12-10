// The games featured on the site: header menu, game cards and the color bar on match cards.
// slug is PandaScore's videogame.slug.
export const FEATURED_GAMES = [
  { slug: "league-of-legends", name: "League of Legends", color: "var(--brj-flag-blue)" },
  { slug: "cs-go", name: "Counter-Strike", color: "var(--brj-alt-green)" },
  { slug: "valorant", name: "Valorant", color: "var(--brj-error)" },
  { slug: "ow", name: "Overwatch 2", color: "var(--brj-alt-yellow)" },
  // Orange is used for Dota 2 in the home design; it is not one of the named palette colors.
  { slug: "dota-2", name: "Dota 2", color: "#ff9a04" },
  { slug: "r6-siege", name: "Rainbow Six", color: "var(--brj-flag-green)" },
];

const BY_SLUG = new Map(FEATURED_GAMES.map((game) => [game.slug, game]));

export const findGame = (slug) => BY_SLUG.get(slug) || null;

export const gameImage = (slug) => `/images/home/games/${slug}.webp`;

// Color of the bar that identifies a match's game on cards. Other games get a neutral gray.
export const gameColor = (videogame) => findGame(videogame?.slug)?.color || "var(--brj-fog)";

// Where the game filter scrolls to: the live list when the game has live matches, the upcoming list otherwise.
export const gameSectionHash = (slug, liveMatches = []) =>
  liveMatches.some((match) => match.videogame?.slug === slug) ? "#partidas-ao-vivo" : "#proximas-partidas";
