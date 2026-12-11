# BRjogando: notes for agents

BRjogando (brjogando.com.br) follows Brazilian teams and players in esports: live, upcoming and
past matches, a match modal with everything about a match, live chat, and news. Portuguese (pt-BR) at
`/`, English at `/en/…`. Read this before changing anything; `HANDOFF.md` has the state of the
latest working session and the open items.

## Stack and layout

- **Nuxt 4** with **server-side rendering** (`ssr: true`), Vue 3, Vuetify 3, Pinia, `@nuxtjs/i18n`.
  Vuetify loads on demand (`vite-plugin-vuetify`, set up in `nuxt.config.ts`): only the `<v-…>`
  components the templates use, and their CSS, reach the browser. Don't go back to registering all
  of `vuetify/components`; that put about 100 KB more JavaScript (gzipped) in every page.
- **Nitro server** (`server/`) runs the chat (Socket.IO), the APIs and the data jobs, with **SQLite**
  through Node's built-in `node:sqlite` (`.data/chat.sqlite`, not in git).
- **Match data** comes from PandaScore through Nitro only. `server/live/` keeps the running,
  upcoming and recent match lists in memory, and also works out which teams and players are Brazilian.
  The browser asks our `/api/matches`, never PandaScore. (The old Netlify functions are gone.)
- Standard Nuxt 4 folders: the app in `app/`, the server in `server/`, code used by both in
  `shared/` (import as `#shared/...`), translations in `i18n/`, static files in `public/`.
- Design system: `docs/design-system.md` (tokens in `app/assets/style/tokens.scss`). Figma files and
  original artwork live in `design/`, which is git-ignored.

```
app/components/modals/   MatchModal (the match modal), MatchModalHost, PlayerCard, PastMatch,
                         HeadToHead, MatchPosts, MatchLinks, TournamentInfo
app/composables/         useMatchDetails (all match modal logic), useMatchModal (?match= in the URL),
                         useChat, useChatWindow (detached chat windows), useDarkMode, useLocaleSwitch
app/pages/               index, chat (detached chat window), admin, partida/[id], institutional/*
server/api/              matches (lists), matches/[id] (+ posts, links, summary), rosters,
                         tournaments/[id]/road, head-to-head, players/[id], news, admin/*
server/live/             matches.js (lists, refresh + poll), brazil.js (Brazilian ids), store.js (.data/live/),
                         archive.js (matches that ended), rosters.js (roster cache), lookup.js (one match)
server/utils/            pandascore.js (every PandaScore call: shared rate limiter), rateLimit, requireAdmin
server/chat/             db.js (schema + migrations), validate.js, geo.js, client-info.js
server/news/             sources.js (sites and their HTML structure), feed.js (sitemap reader + cache)
server/plugins/          socket.io (chat), news (cache warm-up), retention (data cleanup), live (match jobs)
```

## Running it

- `npm run dev` serves everything on **http://localhost:3000**. The server needs
  `API_PANDASCORE_TOKEN` in the environment or a local, git-ignored `.env` (there's no `.env.example`;
  the variables are listed in `DEPLOY_GUIDE.md` and the table below).
- Production: one Docker container (`Dockerfile`) deployed with Coolify on a VPS, behind Cloudflare
  through a Cloudflare Tunnel (no open ports, Coolify domain `http://…`, HTTPS at Cloudflare); see
  `DEPLOY_GUIDE.md`. Rocket Loader must stay off (it breaks hydration).
  There's no Netlify any more (no functions, no `netlify.toml`).
- Vite sometimes shows a stale "Compile error" toast when it read a file while it was being written.
  Check the file compiles (`curl localhost:3000/_nuxt/<path>`); restarting the dev server clears the toast.
- `/admin` takes the password `admin` in development only. Production needs `NUXT_ADMIN_TOKEN`.

## Rules we live by

### Data sources and their terms

- **Never scrape Liquipedia.** Their API terms forbid automated access to HTML pages, and their
  MediaWiki API is "not supported" for data use. We deleted a headless-browser crawler for this
  reason. Liquipedia links are plain links the visitor clicks:
  `https://liquipedia.net/<wiki>/Special:Search?search=<name>&go=Go`, which opens the page when the
  name matches. Their data API (LiquipediaDB) needs an approved request; we chose not to apply for now.
- **PandaScore is on the free plan**: 1,000 requests per hour **and 60 per minute** (429 with
  Retry-After past that). Every call goes through `server/utils/pandascore.js`, which keeps all of
  them under 50/min and 900/h together. Never call `api.pandascore.co` directly.
  - Free (tested): match lists, `/matches?sort=-modified_at` (what we poll), tournaments with
    brackets, standings, rosters, teams, players (`filter[nationality]=BR`), series, reference data
    (maps, agents, champions, heroes).
  - Paid (403): per-game detail (`/csgo/games/{id}`: which map, picks), all stats, live rounds and
    events. Free match objects list games with only winner and length, no map.
  - Standings carry wins and losses only for group stages; bracket stages give rank and last match.
  - No city for LAN events: tournaments only have `country` (ISO code) and `region`. The lower third
    shows the host country for LAN and hybrid events only (for online ones it's the organiser's).
  - Budget: the list jobs use about 150/h (poll every 30 s while something is live, 90 s otherwise;
    full refresh every 10 min; Brazilian discovery about 35 requests a day). Visitor routes are
    cached: head-to-head 1 h, players 1 h, rosters 1 h, finished match summaries 24 h, road to the
    title 1 min while live / 5 min / 6 h when over, a single match 1 min (and never again once it
    ended: it's archived). Any new call must be cached too.
- **"Brazilian"** means a team with a Brazilian player (`nationality` BR) or location BR, or a
  Brazilian player in a one-on-one game (`server/live/brazil.js`). So an international team with one
  Brazilian player counts (G2 Valorant, for example).
- **News comes from sitemaps** (`server/news/sources.js`, which documents each site's HTML), read on
  the server because of CORS, cached and refreshed every 20 minutes. Pages never wait for it: the API
  answers from memory. News links are followed links (`rel="noopener"`, no `nofollow`) in a new tab.
- **X posts**: content comes from X's official oEmbed endpoint. "Verified" (needed for visitors to
  add a post) comes from `cdn.syndication.twimg.com`, the endpoint X's own embeds use. It is
  undocumented and may change; when it fails, visitors get "couldn't read this post" and nothing is added.
- Don't get around bot protection (Cloudflare challenges and the like). If a host blocks us, use
  something else.

### Privacy (LGPD)

- The privacy policy (`app/pages/institutional/privacy.vue`, English and Portuguese) must match what
  the code collects. **When you add or change anything that collects, stores or shares personal
  data, update the policy and its `UPDATED_AT` date in the same change.**
- Bookmarked matches live only in the visitor's browser (`localStorage`, `useBookmarks` and
  `plugins/bookmarks.client.js`), never on the server; the policy's "Preferences" item says so.
  Bookmarks of matches no longer live or upcoming are removed automatically.
- Chat messages and X posts store the sender's IP, User-Agent, browser, OS and device to trace bad
  actors. Visitors never get these back from any API; only the admin API returns them.
  `server/plugins/retention.js` clears them after **12 months**. The messages stay.
- No third-party requests we don't disclose: fonts are self-hosted (`@fontsource`), not Google Fonts.
  The disclosed third parties are Google Analytics and Cloudflare (every request passes through it).
  Adding a Cloudflare feature that touches visitor data (Web Analytics, for example) means updating
  the policy too.
- Behind a reverse proxy, set `NUXT_CHAT_CLIENT_IP_HEADER`, or every record gets the proxy's IP.
  Production is Cloudflare → Cloudflare Tunnel → Coolify's proxy → app, so it's `cf-connecting-ip`.
  `x-forwarded-for` would give the tunnel's internal address for everyone. It's trustworthy only
  because the app is reachable solely through the tunnel: never publish its port.

### Data and storage

- One SQLite file for everything (`users`, `messages`, `match_posts`, `custom_links`, `match_snapshots`).
  **Migrations in `server/chat/db.js` are append-only**: add a new entry at the end, never edit an old one.
- A chat room is only a label on its messages (`global`, `match:<id>`, `player:<id>`); nothing is
  stored for a room until someone sends its first message, so unopened rooms cost nothing.
- Rosters are kept by match id in the Pinia store (`stores/games.js`), not on match objects: a match
  opened by link is first a separate copy, then the copy in its list.
- SQLite, the in-memory match lists and their polling timer need a persistent server: production is
  one Docker container on a VPS (Coolify) with persistent storage on `/app/.data`. Never serverless.
  Database backups: `deploy/backup.mjs` (SQLite `VACUUM INTO`), run as a Coolify Scheduled Task.
- `.data/live/` keeps the match lists and the Brazilian ids between restarts, so a dev reload doesn't
  spend PandaScore requests rediscovering them. Safe to delete; they are rebuilt.

### The match modal

- One modal: `components/modals/MatchModal.vue` ("Arena"), chosen over two other designs on 2026-12-10.
  It has a broadcast scoreboard over the game artwork and the tournament as a lower third. Below that,
  every section is visible in one scrolling column, with no tabs: streams, lineups, head-to-head,
  posts from X, road to the title, relevant links. Each section is an accordion, open at first except
  the road to the title. Chevrons point down/up, never sideways (sideways reads as "leave the modal").
  The live chat stays open beside the column; on phones it sits between the streams and the lineups,
  and its "detach" opens a layer over the modal (8px margin, rounded) instead of a new window.
- **Motion (owner, 2026-12-11): every expand/shrink and every modal opening/closing uses a Vuetify
  transition**: `v-expand-transition` (with `group` for lists, as in `home/live/List.vue`) for
  content that grows or shrinks, and `v-dialog`'s `transition` for modals (the default, or
  `dialog-bottom-transition` for layers from the bottom). Never a bare `v-if` jump. The upcoming
  grid's "Load more" (`pages/index.vue`) predates this rule and animates its height by hand,
  because a CSS grid doesn't suit the expand transition.
- Touch screens: text fields are at least 16px (`main.scss`), or iOS Safari zooms in on focus and the
  page ends up wider than the screen.
- Road to the title ("round by round", chosen on 2026-12-11 over a full bracket and a path view):
  data from `/api/tournaments/<id>/road`, fetched only when the accordion is first opened; reasoning
  in `useRoad` (where a match's teams come from, who is still standing); layout in
  `components/modals/road/`. Round chips and stages are carousels when they don't fit.
- One-on-one games (StarCraft): opponents are players. Cards show their nation's flag; the modal
  keeps the photo with the flag on the crest's corner (teams get their organisation's flag there).
  PandaScore keys their results by `player_id`, not `team_id`, and head-to-head asks `/players/…`.
- Logic lives in `useMatchDetails`; the component is layout. Keep it that way.
- Other modals stack on top of it (player card, past match result). Closing one goes back one step.
- Light and dark theme follow the site switch. Dark styles key off an ancestor `[data-theme="dark"]`.
- Streams are grouped by platform (Twitch, YouTube, Kick…), each stream a compact chip (channel,
  language, Official), never a big banner. The highlighted one: a Portuguese stream for Portuguese
  visitors when there is one, otherwise the official stream (`primaryStream` in `useMatchDetails`).

### Share tags (Open Graph)

- `usePageSeo` renders the title, description, `og:*`, `twitter:*`, canonical/hreflang and JSON-LD
  on the server: the home page's (`pages/index.vue`), or a match's on its own page
  (`pages/partida/[id].vue`) or on the home page with `?match=<id>` (canonical to the match's page).
- A match's image is drawn on demand at `/og/match/<id>.png` (`server/og/render.js`: satori → SVG,
  resvg → PNG). Fonts and the logo live in `server/assets/`; team logos and flags are fetched and
  embedded by the server. resvg can't read WebP, so a WebP logo falls back to initials. The home
  page (and the image route's fallback) uses `public/og-home.png`: the logo on `--brj-black-piano`,
  lettering `--brj-white`, arrow `--brj-flag-yellow`, generated once from `Logo-Default.png`.
- Language of the tags: the address's. Previews are fetched by the apps' servers (no cookie, a data
  centre's IP), so the share button copies the link in the sharer's language (`/partida/<id>` or
  `/en/partida/<id>`). Old links with `?lang=en` still go to English. Round names are translated with
  `shared/utils/rounds.js`, shared with the road to the title.
- Drawing takes about 0.25 s of CPU, during which the server does nothing else (chat included). The
  public route defends itself; keep these when changing it:
  - only matches in the live lists are drawn; any other id gets the generic logo (no PandaScore call)
  - one drawing at a time
  - 6 new drawings per visitor per minute; past that, the last image or the generic one, never an error
  - images kept a minute while live, ten minutes otherwise, 100 at most, newest version per match
- `findMatch` (`server/live/lookup.js`) remembers unknown ids (404) for ten minutes.
- Tags need absolute URLs: set `NUXT_PUBLIC_SITE_URL` in production.

### Languages and addresses (decided 2026-12-11)

- `@nuxtjs/i18n` strategy `prefix_except_default`: Portuguese at `/…`, English at `/en/…`. Every page
  renders its canonical and hreflang links (`useAlternateLinks`, called by `app.vue`; a match
  overrides them with its `/partida/<id>` addresses). `sitemap.xml` lists both languages.
- Internal links use `<NuxtLinkLocale>` or `useLocalePath()`, never a bare `"/"` or a route name
  (route names carry the locale now). The header switch is a real link to the other language.
- Never redirect by Accept-Language: crawlers would lose a language. Only the visitor's explicit
  choice (the switch's `brjogando-locale` cookie) redirects, on the first server render
  (`middleware/locale-preference.global.js`).

### Server rendering and match pages (2026-12-11)

- The home page's lists are rendered on the server (`gamesStore.loadForServer`): crawlers and AI
  agents read only the HTML. Only the first 24 upcoming matches go in the page (the list is ~700 KB);
  the browser loads the rest (`fetchAll`, versioned).
- Anything the server can't know must render the same in both passes and change after hydration:
  times use `useClientTime` (Brasília time and the server's clock until hydrated, then the
  visitor's), and `useHydrated` covers the rest (the header renders before the home page loads its
  lists). Vuetify gets a screen size guessed from the User-Agent (`plugins/vuetify.js`). Check new
  components for hydration warnings on desktop and phone.
- Match cards, rows and agenda entries are links to `/partida/<id>` (`matchPath`); a plain click
  opens the modal in place (`openFromLink`), ctrl/cmd-click opens the page.
- `/partida/<id>` is a real page: a server-rendered summary (score or start time in Brasília time,
  event, streams, one answer sentence) with SportsEvent and BreadcrumbList JSON-LD, and the modal
  opens over it in the browser; closing goes home. Indexed only when the match is Brazilian
  (otherwise `noindex, follow`); the sitemap lists the Brazilian matches in the live lists.

### Match archive (2026-12-11)

- Every match seen ending (finished or canceled) is saved in `match_snapshots`
  (`server/live/archive.js`): PandaScore's match object, deflated (~1 KB), plus the squads when the
  roster cache had them. The data is ours once PandaScore sent it (owner's decision). No visitor data.
- Written by the live job (polls, refreshes, and the saved past list at boot) and by `findMatch`
  when it had to ask PandaScore for an old match, so any match costs PandaScore at most one request.
  `findMatch` reads live lists → archive → PandaScore; the result route reads the archive too.
- Squads: when a match with a Brazilian side or an S-tier event goes live, the live job loads its
  rosters once (`server/live/rosters.js`, shared with `/api/rosters`), and the archive keeps them.
  The modal uses an archived match's `lineups` instead of today's roster. PandaScore lists coaches
  as active players with no role, so pages say "squads", never "starting lineup".
- Indexing (`isIndexable`): a Brazilian side, X posts, or known squads. Everything else is archived
  but `noindex`. `/api/matches/<id>/page` gives the page its squads, posts and the verdict, without
  PandaScore; the sitemap lists the newest 5,000 indexable archived matches.
- Chat is not shown on match pages: indexed chat would need moderation and a line in the privacy
  policy first.

### Code style

- Comments say why, in plain English. Keep them up to date when you move or rename things.
- In translations (`i18n/i18n.config.js`), vue-i18n treats `@`, `{`, `}` and `|` as syntax. Put
  long text with email addresses in the component (see the privacy page), not in i18n.
- Every user-facing string exists in English and Portuguese.
- Validate everything from visitors on the server (`parseId`, `parsePostUrl`, `parseLinkUrl` only
  accepts http(s)), and rate-limit public writes (`server/utils/rateLimit.js`).
- When a mass edit uses a script, check what it matched before writing: an empty match string
  once filled a 32 KB file to 19 MB.

### Git

- Commit messages: lowercase, imperative, like the history (`add …`, `redesign …`), with a short body.
- Commit only when asked; don't push or open a pull request unless asked.
- Never commit `.env`, `.data/` or `design/`.

## Environment variables

| Variable | Purpose |
|---|---|
| `API_PANDASCORE_TOKEN` | PandaScore token (read by Nitro) |
| `NUXT_PANDASCORE_TOKEN` | Optional override for Nitro routes |
| `NUXT_ADMIN_TOKEN` | Password for `/admin` (required in production) |
| `NUXT_PUBLIC_SITE_URL` | Base of share links and images, e.g. `https://brjogando.com.br` (production) |
| `NUXT_CHAT_DB_PATH` | SQLite file (default `.data/chat.sqlite`) |
| `NUXT_CHAT_CLIENT_IP_HEADER` | Header with the visitor's IP behind a proxy (`cf-connecting-ip` in production) |
