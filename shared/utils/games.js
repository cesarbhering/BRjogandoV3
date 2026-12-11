// The games featured on the site, shared by the app (header menu, game cards, the colour bar on match
// cards, game pages) and the server (/api/games, the sitemap).
// slug: PandaScore's videogame.slug. page: the game page's address, /jogos/<page> (pages/jogos/[game].vue).
export const FEATURED_GAMES = [
  { slug: "league-of-legends", page: "league-of-legends", name: "League of Legends", color: "var(--brj-flag-blue)" },
  { slug: "cs-go", page: "counter-strike", name: "Counter-Strike", color: "var(--brj-alt-green)" },
  { slug: "valorant", page: "valorant", name: "Valorant", color: "var(--brj-error)" },
  { slug: "ow", page: "overwatch-2", name: "Overwatch 2", color: "var(--brj-alt-yellow)" },
  // Orange is used for Dota 2 in the home design; it is not one of the named palette colors.
  { slug: "dota-2", page: "dota-2", name: "Dota 2", color: "#ff9a04" },
  { slug: "r6-siege", page: "rainbow-six-siege", name: "Rainbow Six", color: "var(--brj-flag-green)" },
];

const BY_SLUG = new Map(FEATURED_GAMES.map((game) => [game.slug, game]));
const BY_PAGE = new Map(FEATURED_GAMES.map((game) => [game.page, game]));

/** A featured game by PandaScore slug, or null. */
export const findGame = (slug) => BY_SLUG.get(slug) || null;

/** A featured game by its page address (/jogos/<page>), or null. */
export const findGameByPage = (page) => BY_PAGE.get(page) || null;

/** The game page's path (before the language prefix), or null for games without a page. */
export const gamePagePath = (slug) => {
  const game = findGame(slug);
  return game ? `/jogos/${game.page}` : null;
};
