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
app/components/home/live/ Board (desktop live matches), Tile (its tiles), List (phones, game pages)
app/pages/               index, chat (detached chat window), admin, partida/[id], jogos (+ [game]), times (+ [slug], [game]/[team]), palpites,
                         institutional/*
app/utils/               liveMatch (what live cards show), streamInfo (stream platform, channel,
                         highlighted stream), games (art, colours), brazil, schedule…
server/api/              matches (lists), matches/[id] (+ posts, links, summary, page), rosters, teams (+ [slug]),
                         tournaments/[id]/road, head-to-head, players/[id], news, games, viewers, admin/*
server/live/             matches.js (lists, refresh + poll), brazil.js (Brazilian ids), store.js (.data/live/),
                         archive.js (matches that ended), rosters.js (roster cache), lookup.js (one match),
                         viewers.js (stream audiences), teams.js (team pages), csRanking.js + csSquads.js (Valve),
                         gameDetails.js (matches game by game: dota.js, lol.js, gameMatch.js)
server/utils/            pandascore.js (every PandaScore call: shared rate limiter), rateLimit, requireAdmin
server/chat/             db.js (schema + migrations), validate.js, geo.js, client-info.js
server/news/             sources.js (sites and their HTML structure), feed.js (sitemap reader + cache)
server/surf/             parse.js (worldsurfleague.com's pages), surf.js (events, the job, what the pages get)
server/plugins/          socket.io (chat), news (cache warm-up), retention (data cleanup), live (match jobs)
```

**The phone app** (Capacitor, branch `mobile-app`) is this project built with `BRJ_APP=1`: read `MOBILE.md`
before changing `app/mobile/`, `isApp` code or the shape of an API answer.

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
- **In `<style lang="scss">` blocks, write comments as `/* … */`, never `//`.** A `//` comment
  (especially one with quotes or apostrophes) makes the dev server's HMR throw a false
  `CssSyntaxError` ("Unknown word") after an edit, and the page stops updating until a restart.
- A page that reloads in a loop in one browser but not in a fresh one: a service worker left on
  `localhost:3000` by another project (the dev log shows requests for `/service-worker.js`; we have
  none). Unregister it in DevTools → Application.
- `/admin` takes the password `admin` in development only. Production needs `NUXT_ADMIN_TOKEN`.

## Web first, then the app (owner, 2026-12-13)

New features are built for the website first, because it's simpler to test and maintain; the app follows later, in a
version of its own, once its first version is public. Until then:

- A shared component that gets a web-only feature checks `isApp` (as `TeamLink` does), so the app's build still works.
- Don't change an API answer in a way that breaks the app version on people's phones: add fields, don't rename or remove.
- Write what the app is missing in `MOBILE.md`, "On the website, not in the app yet".

## Phone app: where it stands (2026-12-17)

Android and iPhone app, Capacitor 8, ID `br.com.brjogando.app` in both stores. Worked on in the branch
`mobile-app`, in its own folder (git worktree) `../BRjogandoV3-app`, and merged into `master` for its server part.
Read `MOBILE.md` first: how it works, decisions, building and publishing, to-do.

- **Goal**: notifications (10 minutes before, live, final result, each with a switch). No accounts. No chat and
  no adding X posts in the first version. One set of screens for both phones, so not React Native.
- **On Google Play: build 7 (`66f22bc`) is in Google's review (sent 2026-12-17).** Build 4 was rejected ("users cannot
  scroll", fixed in build 5); 7 has the fix, plus surf and UFC (owner, 2026-12-17). Build 4 mustn't stay on any track.
  Never send 2 or 4 again. Until the review ends, don't push to `mobile-app` without a reason (each push is a build).
- **Builds on internal testing before that**: 5 (run #5, `e1c9662`: the scroll fix) and 6 (run #6, `4bcf5ab`: the
  question at the first save). The build number is GitHub's run number. A new build updates in place: never uninstall
  to update (an uninstall left the Play Store answering "try again" until its data was cleared).
- **Notifications work on a real device** (owner's Android 10 tablet, 2026-12-15): a match's notification and the
  admin's test both arrived. A phone registers only when one of the app's switches is on; the app checks in when
  something changes, or once a week, not every time it opens. Since build 6 it asks once, at the first save, whether
  to notify when matches start (`AskOnSave.vue`); never on by default, because the policy's basis is consent.
- **Testing notifications**: `/admin` (and `/en/admin`), "Notificações do app": the registered phones with a "Testar"
  each (`server/api/admin/push-devices.get.js`, `push-test.post.js`). It also says when the Firebase key is missing.
  While the app is on screen, a notification shows as a toast inside it, not in Android's shade.
- **Scrolling**: `overscroll-behavior-y` must stay on `html`, never on `body` (`app/mobile/style.scss`): on body,
  which `overflow-x: hidden` turns into a box of its own, it swallowed every vertical swipe. Reproduced and checked
  in headless Chrome with touch emulation (CDP `Input.synthesizeScrollGesture`); worth repeating after layout changes.
  Since build 7 the cloud build also swipes on the virtual phone and fails when a screen doesn't move.
- **Modals kept in the address take `:close-on-back="!isApp"`**: the router closes them. Dialogs over them are closed
  first by `plugins/app-native.client.js`. A new modal of that kind needs both (its query key is listed there).
- **Firebase: done by the owner.** Project `brjogando-def70`, only Cloud Messaging, for Android and iPhone. The two
  config files are in place in that folder and git-ignored (a fresh clone needs them again, from the
  Firebase console): `android/app/google-services.json`, `ios/App/App/GoogleService-Info.plist`.
- **Apple: waiting.** The developer account is in review. Until it's approved: no App ID, no push key
  (`.p8`, to upload to Firebase), so no notifications on iPhones. Don't block on it: Android comes first.
- **Google Play**: the owner has a company account, so there is no 12-tester, 14-day requirement.
- **Server key**: `NUXT_FIREBASE_SERVICE_ACCOUNT` in Coolify (base64 of the service account file), working. The owner
  keeps the file; never read it, print it or put it in git. The Android upload key is in `~/BRjogando-android-key`: the same rules.
- **No Android Studio or Xcode on the Mac, by the owner's choice**: GitHub Actions builds and signs the Android app.
- **The repository is public.** Keys only as GitHub or Coolify secrets.
- **Next**: Google's answer on build 7 (`HANDOFF.md`, "Start here"); then what `MOBILE.md` lists under "To do".
- The EA FC art is our own drawing and StarCraft II uses the public-domain wordmark, since 2026-12-12 (rights).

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
    cached: head-to-head 1 h, players 1 h, rosters 1 h, team pages 12 h, finished match summaries 24 h, road to the
    title 1 min while live / 5 min / 6 h when over, a single match 1 min (and never again once it
    ended: it's archived). Any new call must be cached too.
- **"Brazilian"** means a team with a Brazilian player (`nationality` BR; in Counter-Strike, one in Valve's squad when Valve lists the team) or location BR, or a
  Brazilian player in a one-on-one game (`server/live/brazil.js`). So an international team with one
  Brazilian player counts (G2 Valorant, for example).
- **Arena of Valor** comes from PandaScore as "King of Glory" (`kog`, Honor of Kings): `server/live/game.js`
  tells them apart by league when a match is served and gives it our own slug, `aov`. A new league
  showing the wrong game is fixed there.
- **Teams without a logo** show a flag, else their initials (`TeamInitials.vue`). The flag is PandaScore's
  country for the team or, when it has none, its players' most common nationality
  (`server/live/countries.js`: one request for all such teams, each at most once a day).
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
- Bookmarked matches live only in the visitor's browser (`localStorage`, `useBookmarks`, `useSaved` and
  `plugins/bookmarks.client.js`), never on the server; the policy's "Preferences" item says so.
  Bookmarks of matches no longer live or upcoming are removed automatically.
- Followed teams and players (one-on-one games) are kept the same way, and never removed automatically.
  **Following a team bookmarks every match of it** (owner, 2026-12-12), worked out when asked, never
  copied: a match is bookmarked by hand, or because a side is followed and the visitor didn't remove
  that match (an exception, which doesn't unfollow). The three lists are explained in `useSaved`; ask
  `useBookmarks().isBookmarked(match)` with the match, not its id. "Salvos" is the only filter for both.
  A follow is for one game's team: PandaScore gives an organisation a different team id in each game.
  Sending any of it to the server (notifications, planned) means changing the policy first.
- Chat messages and X posts store the sender's IP, User-Agent, browser, OS and device to trace bad
  actors. Visitors never get these back from any API; only the admin API returns them.
  `server/plugins/retention.js` clears them after **12 months**. The messages stay.
- No third-party requests we don't disclose: fonts are self-hosted (`@fontsource`), not Google Fonts.
  Game icons are bundled too (`plugins/iconify.js`, Iconify's offline component), never fetched.
  The disclosed third parties are Google Analytics and Cloudflare (every request passes through it).
  Adding a Cloudflare feature that touches visitor data (Web Analytics, for example) means updating
  the policy too.
- Behind a reverse proxy, set `NUXT_CHAT_CLIENT_IP_HEADER`, or every record gets the proxy's IP.
  Production is Cloudflare → Cloudflare Tunnel → Coolify's proxy → app, so it's `cf-connecting-ip`.
  `x-forwarded-for` would give the tunnel's internal address for everyone. It's trustworthy only
  because the app is reachable solely through the tunnel: never publish its port.

### Data and storage

- One SQLite file for everything (`users`, `messages`, `match_posts`, `custom_links`, `match_snapshots`).
  (Also `teams`, `team_slugs`, `predictions` and the `push_*` tables.)
  **Migrations in `server/chat/db.js` are append-only**: add a new entry at the end, never edit an old one.
- A chat room is only a label on its messages (`global`, `match:<id>`, `player:<id>`, `ufc:<id>`, `surf:<key>`); nothing is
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
  the lineups (owner, 2026-12-13) and the road to the title. Chevrons point down/up, never sideways (sideways reads as "leave the modal").
  The live chat stays open beside the column; on phones it sits between the streams and the lineups,
  and its "detach" opens a layer over the modal (8px margin, rounded) instead of a new window.
- **Motion (owner, 2026-12-11): every expand/shrink and every modal opening/closing uses a Vuetify
  transition**: `v-expand-transition` (with `group` for lists, as in `home/live/List.vue`) for
  content that grows or shrinks, and `v-dialog`'s `transition` for modals (the default, or
  `dialog-bottom-transition` for layers from the bottom). Never a bare `v-if` jump, and never
  `<details>` (Safari can't animate it: the match modal's sections are `modals/MatchSection.vue`). Full-screen modals on phones
  slide up (`dialog-bottom-transition`, timed in `main.scss`), without blurs inside. The upcoming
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
- Google checks every Event in the JSON-LD, nested ones too: each needs `startDate` and `location`, and wants image, endDate,
  description, organizer and offers (watching is free: price 0). The tournament (`superEvent`) has all of it or isn't there.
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
  overrides them with its `/partida/<id>` addresses). `sitemap.xml` lists both languages; `/sitemap.html` shows the
  same list to people (`server/live/sitemap.js`), to check what search engines are told. Browsers dropped XSLT (Chrome,
  November 2026), so `public/sitemap.css` makes `sitemap.xml` show its own tags; never an XSL stylesheet.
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
  event, streams, one answer sentence, squads, X posts) with SportsEvent and BreadcrumbList JSON-LD.
  Visitors see the page itself, never an automatic modal (owner, 2026-12-11): its "open the full
  match" button opens the modal over it (`?match=<id>`), and closing returns to the page.
  `useMatchModal` opens the modal only from `?match=`. Indexed only when the match is Brazilian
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

### Live matches on the home page (chosen 2026-12-11)

- **Highlighted match, beside the banner on desktop** (owner, 2026-12-13; `shared/utils/highlight.js`): any live match with a
  Brazilian side, whatever the audience of the others; without one, the most watched, if over 20,000 viewers, with a line above it saying that no Brazilian is live. To see each case: `/?demo` in development (`components/dev/HighlightDemo.vue`). It
  ignores the filters and isn't repeated in the board, which then has only tiles. Nobody qualifies: the board has the spotlight.
- Desktop (`home/live/Board.vue`): the first match gets a spotlight (`Spotlight.vue`; two columns, two rows) over its
  game's art, with a "watch" button to the stream the modal would highlight; the others are tiles
  (`Tile.vue`) beside and below it. 3, 4 or 5 columns by window width only:
  cards keep their size however few matches there are, and few are centered (owner, 2026-12-11).
  Up to three rows, the rest under "Show all" (expand transition). No carousel.
- Nothing live (or nothing that passes the filters): the whole section is gone, on the home page and on
  game pages (owner, 2026-12-12). No "nothing is live" message.
- Phones and game pages (`home/live/List.vue`): a live board, one row per match (game, flag, tier,
  audience; teams around a score pill; event and a direct watch link), four rows then "Show all".
- Order (`pages/index.vue`, `pages/jogos/[game].vue`): S-tier first, then most watched.
- **The home page's upcoming list shows only the next 72 hours** (owner, 2026-12-15): cards, phone agenda, the game cards'
  counts and surf's events. Game and team pages keep their whole lists.
- **What a live playoff match is worth** ("Vale o título", "Quem perder está fora"; owner, 2026-12-13): `StakeLine`, from the stage and
  round names (`shared/utils/stakes.js`), saying only what is true of every event. Live cards, spotlight and modal.
- What a card shows comes from `liveView` (`utils/liveMatch.js`), the highlighted stream from
  `pickPrimaryStream` (`utils/streamInfo.js`), shared with the modal. A link can't hold another link
  or a button: the watch link and the bookmark are siblings of the match link, never inside it.
- A game without artwork gets a plain black strip on upcoming cards (`cards/Big.vue`), never another
  game's image, so missing art is easy to spot. Every game PandaScore lists has art now: cards use
  `app/assets/image/*Bg.*` (392×136 shape, white logo in the middle of the right side, at most 54 tall
  so the stage band fits under it); everything else uses `gameArt` (`utils/games.js`), without a logo.

### Viewer counts (2026-12-11)

- `server/live/viewers.js` asks Twitch (Helix), Kick (official public API) and YouTube (Data API v3)
  once a minute, only for running matches' streams; visitors never cause a platform request. The
  browser reads `/api/viewers` after hydration (`useViewers`), so counts never cause hydration
  mismatches.
- Keys: `TWITCH_API_KEY` and `KICK_API_KEY` hold `<client id>:<client secret>`; `YOUTUBE_API_KEY` is
  a plain key. In production they're Coolify variables; locally the owner's `~/.zshrc` (no `.env`).
  Never print them. Each platform works without the others.
- YouTube's free quota is 10,000 units a day: a channel link costs a 100-unit search, so each
  channel is searched at most every 30 minutes and searches stop past 6,000 units a day.
  Never Kick's unofficial endpoints (Cloudflare bot protection).

### Game pages (2026-12-11)

- `/jogos` lists the featured games (`FEATURED_GAMES` in `shared/utils/games.js`, each with a `page`
  slug; `hero: false` leaves one out of the home page's cards, like Overwatch 2); `/jogos/<page>` shows its live, upcoming and recent matches (the recent ones join the lists
  with the archive), server-rendered, with answer sentences and JSON-LD. The header's "Jogos" menu
  leads there; the logo goes to `/`. The old `/institutional/games` 301-redirects to `/jogos`.
- `/api/games/<page>` slims the match objects (the page was ~140 KB before); keep new fields lean.

### Team pages (2026-12-13)

- `/times` lists the Brazilian teams by game, `/times/<game>` one game's (`/times/cs2`); `/times/<game>/<team>` is one team
  (`/times/cs2/furia`; owner, 2026-12-15, for search): next matches, squad, last 20 results, news and,
  in Counter-Strike, its world ranking. PandaScore has one team per organisation and game, so FURIA has several pages.
  Names link there through `TeamLink` (modal, match page, followed teams). The address is worked out from the game (our short
  name, `teams` in `FEATURED_GAMES`: cs2, lol, r6…) and the name without "Esports", "Gaming" and the like (`shared/utils/teams.js`),
  so links never go through a redirect. Breadcrumb: Home › Teams › CS2.
- `server/live/teams.js`: tables `teams` and `team_slugs`, which keeps every address a team had, by name (`cs2/furia`) and
  PandaScore's slug (the older `/times/<slug>`): an old address redirects (301). Only teams seen in a match have a page;
  an unknown one is a 404 without asking PandaScore. Two requests per team, at most every 12 h, 100 teams an hour. Once per
  installation it also looks up who played in the last 120 days (about 50 requests; `.data/live/teams-seeded.json`).
- Indexed only when Brazilian, like matches. The sitemap has the ones that played in the last 120 days.
- **Counter-Strike squads come from Valve, PandaScore only as the fallback** (owner, 2026-12-13): `server/live/csSquads.js`, used by
  the team pages and by every roster (`rosters.js`: modal, match pages, archive). PandaScore still gives photos, names
  and flags. PandaScore lists coaches and people who left as active players, so never cut
  a squad at five: it hid real players (molodoy, and sato, the only Brazilian of G2's Valorant team).
- The ranking and the squads are Valve's Regional Standings on GitHub (`server/live/csRanking.js`), published about monthly and
  checked once a day. The repository has no license: show positions and squads only, and credit Valve.
- `npm test` also runs `tests/teams.test.mjs` (reading Valve's file, matching teams).

### Predictions, "palpites" (2026-12-13)

- `/palpites`, the match modal and match pages: pick who wins, see how everyone's picks are split, and hear how it went (a
  toast at the next visit, `plugins/predictions.client.js`). **No accounts, money, prizes or betting links**: prizes may fall under
  Brazil's promotion rules, so ask a lawyer before any.
- The rules are in `shared/utils/predictions.js`, for the server and the browser: picks until the scheduled start; canceled matches and
  draws don't count. The split is hidden until you pick (the server enforces it), so nobody just follows the majority, **until the match has
  more than 10 picks** (`PUBLIC_OVER`, owner): then it's public, and shows on every live and upcoming card (`PickSplit`, `usePickSplits`,
  `/api/predictions/splits`, asked once a minute after hydration like the viewer counts).
- **In a match's chat, the side the writer had picked shows beside the nickname** (owner). Saved with the message (`messages.pick`)
  as it was when they wrote. The browser sends its prediction key and the server looks the pick up, so it can't be faked; the
  key isn't kept with the message. Deleting predictions also clears these.
- A visitor is a random key made by the browser on the first pick (`usePredictions`), stored as a hash (`server/predictions/`).
  No IP or name; the limits per address are in memory. Deleted after 12 months, or by the visitor on `/palpites`. The privacy policy says so.
- `npm run mock:predictions` fills the local site with fake picks, results and chat; `-- --clean` removes only those.
- Results aren't stored: worked out from the live lists and the archive whenever they're asked.

### Match mentions in the chat

- Once a match is over, the winner's name is in heavy type and the other side steps back (`chat/MatchMention.vue`). Results
  no longer in the page's lists come from `/api/matches/results` (lists and archive, never PandaScore), asked in batches.

### Matches game by game: Dota 2 and League of Legends (2026-12-13)

- "Jogo a jogo" in the match modal and on match pages (`GameDetails`, `GoldChart`, `useGameDetails`): heroes or champions, bans and players'
  numbers, which PandaScore's free plan doesn't have. `server/live/gameDetails.js` decides when to look, stores what is found
  (`game_details`, about 1 KB a game) and answers `/api/matches/<id>/games`; each game title has a source.
- **How a game is found** (`gameMatch.js`): PandaScore and both sources have **the same length, to the second**, plus a start close by
  and a team's name. Who was on which side comes from the winner, not from names. Covered by `tests/dota.test.mjs` and `tests/lol.test.mjs`.
- A job every 4 min reads finished games of live and recent series; older matches are looked up when opened. A game
  not found is tried over a day or two (`retryMs` of each source), then never. Smaller events are often missing: then the section isn't there.
- Every game of the series has its tab, also without details ("a caminho"): a missing number reads as a mistake (owner).
- **Dota 2: OpenDota** (`dota.js`, `dotaMatch.js`; free, no key), with the gold advantage per minute. Matches up to 60 days old. Requests only through
  `server/utils/opendota.js` (30 a minute, 2,500 a day; they allow 60 and 3,000). Dotabuff has no public API; don't scrape it.
- Dota's game being played, once a minute while a Dota match is live (in memory), shown as a hero duel (`LiveDuel`; owner's choice):
  **Valve's `GetLiveLeagueGames`** (Steam Web API, `STEAM_API_KEY`, through `server/utils/steam.js` only: 10 a minute, 5,000 a day of
  Valve's 100,000) gives each player's numbers (the table under the duel), the bans and the net-worth lead, and has games OpenDota's
  `/live` misses; OpenDota's is the fallback (kills, gold lead, heroes). Valve's numbers are the broadcast's, up to 15 minutes
  behind the game (`stream_delay_s`), and come only once the game clock runs. Neither has history, so the graph starts when we first saw the game.
- Finished Dota games are looked up in OpenDota's pro list, which leaves out smaller leagues (tier C and D). For those, the
  game ids and Valve's league id seen live are kept (`.data/live/dota-seen.json`), and the league's games come from Valve
  (`GetMatchHistory`), each checked on OpenDota by its length. A small league's match never seen live stays without details.
- **League of Legends: Leaguepedia** (`lol.js`, `lolMatch.js`; free, no key), through its MediaWiki API only, never its pages. People fill it in, so
  a game can take hours to appear; matches of any age work. **One request per match**, 8 s apart (`server/utils/leaguepedia.js`): it
  refused us after about seven in a row. CC BY-SA 3.0: the credit must link to it and to the licence. Champion names and
  pictures are Riot's Data Dragon.
- **LoL's game being played: LoL Esports** (`server/utils/lolesports.js`, `lolLiveMatch.js`; the live part of `lol.js`), the API and
  live feed of lolesports.com. **Undocumented** (owner's choice, 2026-12-15, knowing it can change or stop): once a minute while a
  LoL match is live, its event (`getLive`, by team names), the game in progress (`getEventDetails`) and its newest frame (feed,
  a minute back), shown like Dota's (duel, gold graph, totals, players' table). The key is the one their site sends from every
  browser. When it breaks, the page just has no live data; check `[lol]` lines in the log. Tested on the 2026 Worlds final: the
  season is off until January, so it hasn't been seen on a live match yet.
- CS2 and Valorant have no free source we trust.
- **PUBG isn't on the site**: PandaScore lists it, but its matches end in 2020, and 16 teams at once don't fit a site made for two sides.

### Fighting games: Street Fighter 6 and Tekken 8 (2026-12-13)

- From **start.gg** (`server/utils/startgg.js`; `STARTGG_TOKEN`, expires after a year; without it they're simply absent). PandaScore has none.
  `server/live/fighting.js` turns its sets into matches in PandaScore's shape, which join the same lists, so cards, modal, chat, predictions
  and archive treat them like StarCraft's. Their ids start at 900,000,000,000 (`shared/utils/fighting.js`): **never ask PandaScore about those**.
- **Only S-tier and A-tier events** (owner). start.gg has no tiers: ours are in `tierOf` (`fightingMatch.js`), by name and size, from a year of events. S: Evo,
  Capcom Cup, Tekken World Tour finals, Esports World Cup, Combo Breaker. A: known majors, in-person events with 256+ players, World Warrior in
  Brazil or with 256+, Battle Coliseum and Treta. Online weeklies never. A new big event that's missing: add its name there.
- Of each event: the top 8, and abroad every match of a Brazilian. Nationality is what players say on start.gg; `BRAZILIAN_PLAYERS` is for those who don't.
- Matches seldom have a time, so few are "upcoming": the game's page lists the coming tournaments instead. A match shows as live only
  if the organisers start it on start.gg. Once per installation the last 300 days' results go to the archive (`.data/live/fighting-seeded.json`).
- Their terms: credit start.gg wherever its data shows (`MatchSource`, the footer), no gambling, only the data we need. 80 requests a minute, 1,000
  objects each. Their filter by two players doesn't work: `fightingHeadToHead` reads one's last matches and picks the other.
- The artwork is ours (`scripts/fighting-art.mjs`), nothing of the publishers'.

### Surf: the WSL Championship Tour (2026-12-15)

- Brazilians outside esports start with surf (owner), shown only where a Brazilian competes. **Option B** of three mock-ups (owner):
  the event at the centre. A strip on the home page above the live matches while an event's window is open (`SurfLiveStrip`: the day's
  call, the Brazilian in the water, the next one); each upcoming event as one card among the upcoming matches by its first day
  (`SurfEventCard`; an entry in the phone agenda); and the event's page `/surfe/<name>-<year>` (the Brazilians' path round by round,
  every heat with the surfers' flags). A game or the bookmarks filter hides surf; the Brazilian filter keeps it. In the app since build 7.
- **Chat in the event's modal, on the site only** (owner, 2026-12-17), laid out as UFC's: room `surf:<key>`, by our key
  because events months away have no WSL id. A renamed event gets a new address and so a new room. Not on the event's
  page, not in the app.
- **Read from worldsurfleague.com, which has no API. Its terms of use forbid automated copying; the owner chose to read the facts
  anyway** (who surfs which heat, countries, scores, results; never texts, photos or videos), within these limits, kept in
  `server/utils/wsl.js`: one request at a time, 2 s apart, at most 300 an hour; our bot named honestly (robots.txt blocks only AI
  crawlers by name); WSL credited with a link wherever its data shows; **stop if they put up bot protection or ask us to**. Paid
  alternatives looked at: ALT Sports Data (WSL's official partner, for betting), DataSportsGroup (quote only).
- `server/surf/parse.js` follows their markup as of 2026-12-15 (tested in `tests/surf.test.mjs` on hand-written HTML of the same
  shape): a redesign breaks it, and the log says `[surf] … no heats read`. Quirks: two spaces in some tags; quotes plain or `&quot;`;
  older heats show only short names ("M. Pupo"), completed from each heat's analytics data; empty draw slots ("Event seed #23") are
  placeholders. Heats have no times: each morning WSL calls the day on, off or standby.
- `server/surf/surf.js`: the schedule twice a day; an open event every 2 min while a heat is live, 15 min otherwise (the rounds still
  in play; all of them every 3 h); a past event never read, once. Kept in `.data/live/surf.json`, no table. Brazilian = country
  "Brazil" as WSL writes it. An event that's over shows only once read; one whose draw has no Brazilian isn't listed.

### Streams added by the admin (2026-12-13)

- `/admin`, "Transmissões": a link for one match or a whole league (many Brazilian streams aren't official). `server/live/streams.js` adds them to the match's own
  `streams_list` when it's served, so they show in the modal, the "watch" buttons and the match page, and their viewers are counted.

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

- **Commit messages must be semantic** (Conventional Commits; owner, 2026-12-16): `type(scope): description`, as in
  `feat(ufc): add events with brazilians`, lowercase and imperative, with a short body. Types: `feat`, `fix`, `perf`,
  `refactor`, `style`, `docs`, `test`, `build`, `ci`, `chore`, `revert`. The scope is the area (`ufc`, `surf`, `api`,
  `chat`, `seo`…) and may be left out. A breaking change takes a `!` before the colon and a `BREAKING CHANGE:` footer.
  Older commits don't follow this: don't copy their style, and don't rewrite them.
- Commit only when asked; don't push or open a pull request unless asked.
- Never commit `.env`, `.data/` or `design/`.

### Notifications of the phone app (2026-12-12)

- `server/push/`: `store.js` (devices, who is told), `dispatch.js` (what is due, from the live lists, every
  15 s, no PandaScore request), `message.js` (texts), `fcm.js` (Firebase HTTP v1, both platforms).
- Each event of a match goes out once (`push_events`, claimed before sending). Old news isn't sent.
- The rule for "saved" is the same as `useBookmarks`; change both together.
- In development without a key, notifications are written to the log. `npm test` runs `tests/push.test.mjs`:
  run it when touching any of this. These files import each other with `.js`, so Node can run them alone.
- No IP, name or nickname is stored with a device. The privacy policy describes it.

## Environment variables

| Variable | Purpose |
|---|---|
| `API_PANDASCORE_TOKEN` | PandaScore token (read by Nitro) |
| `NUXT_PANDASCORE_TOKEN` | Optional override for Nitro routes |
| `NUXT_ADMIN_TOKEN` | Password for `/admin` (required in production) |
| `NUXT_PUBLIC_SITE_URL` | Base of share links and images, e.g. `https://brjogando.com.br` (production) |
| `NUXT_CHAT_DB_PATH` | SQLite file (default `.data/chat.sqlite`) |
| `NUXT_CHAT_CLIENT_IP_HEADER` | Header with the visitor's IP behind a proxy (`cf-connecting-ip` in production) |
| `NUXT_FIREBASE_SERVICE_ACCOUNT` | Firebase service account (JSON or base64), for the phone app's notifications |
| `TWITCH_API_KEY` | `<client id>:<client secret>` of a Confidential Twitch app (viewer counts) |
| `KICK_API_KEY` | `<client id>:<client secret>` of a Kick app (viewer counts) |
| `YOUTUBE_API_KEY` | YouTube Data API v3 key (viewer counts) |
| `STEAM_API_KEY` | Steam Web API key (Dota 2's game being played: each player's numbers) |
| `STARTGG_TOKEN` | start.gg token (fighting games); expires after a year |
