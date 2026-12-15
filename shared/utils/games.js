// The games featured on the site, shared by the app (header menu, game cards, the colour bar on match
// cards, game pages) and the server (/api/games, the sitemap).
// hero: false keeps a game's page and menu entry but leaves it out of the home page's game cards.
// slug: PandaScore's videogame.slug. page: the game page's address, /jogos/<page> (pages/jogos/[game].vue).
// teams: the game in team addresses, /times/<teams>/<team> (shared/utils/teams.js), as people search for it; short: its name there.
export const FEATURED_GAMES = [
  { slug: "league-of-legends", page: "league-of-legends", teams: "lol", short: "LoL", name: "League of Legends", color: "var(--brj-flag-blue)" },
  { slug: "cs-go", page: "counter-strike", teams: "cs2", short: "CS2", name: "Counter-Strike", color: "var(--brj-alt-green)" },
  { slug: "valorant", page: "valorant", teams: "valorant", short: "Valorant", name: "Valorant", color: "var(--brj-error)" },
  { slug: "rl", page: "rocket-league", teams: "rocket-league", short: "Rocket League", name: "Rocket League", color: "#1e9bff" },
  // Orange is used for Dota 2 in the home design; it is not one of the named palette colors.
  { slug: "dota-2", page: "dota-2", teams: "dota-2", short: "Dota 2", name: "Dota 2", color: "#ff9a04" },
  { slug: "r6-siege", page: "rainbow-six-siege", teams: "r6", short: "R6", name: "Rainbow Six", color: "var(--brj-flag-green)" },
  // From start.gg, not PandaScore (server/live/fighting.js); the slugs are ours. tournaments: their page lists them.
  { slug: "street-fighter-6", page: "street-fighter-6", teams: "sf6", short: "SF6", name: "Street Fighter 6", color: "#ff5a1f", hero: false, tournaments: true },
  { slug: "tekken-8", page: "tekken-8", teams: "tekken-8", short: "Tekken 8", name: "Tekken 8", color: "#d7141f", hero: false, tournaments: true },
  { slug: "ow", page: "overwatch-2", teams: "overwatch-2", short: "Overwatch 2", name: "Overwatch 2", color: "var(--brj-alt-yellow)", hero: false },
];

/** The games of the home page's hero: the cards, and the picker that replaces them on phones. */
export const HERO_GAMES = FEATURED_GAMES.filter((game) => game.hero !== false);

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
