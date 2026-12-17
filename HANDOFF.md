# Handoff: sessions of 2026-12-10 to 2026-12-17

What was built, where things stand, and what is still open. The lasting rules and the reasons
behind them are in `CLAUDE.md`; deployment is in `DEPLOY_GUIDE.md`. Start with the three sections
below; the session logs after them are newest first.

## Start here (2026-12-17)

**Build 7 of the Android app is in Google's review** (the owner sent it on 2026-12-17). It answers the rejection of
build 4 (Broken Functionality, "users cannot scroll"): reproduced with that build's own files, no page scrolled by touch.

- **Build 7** (`66f22bc`, run #7, version code 7), the `google-play` artifact, until 2027-01-16:
  https://github.com/cesarbhering/BRjogandoV3/actions/runs/50125472463/artifacts/17149446908
- **What's in it**: the scroll fix (since build 5); surf and UFC (`MOBILE.md`, "Surf and UFC"); what `master` had since
  build 6; Back closes one thing at a time; no invitation to add X posts; "Source: PandaScore" in Settings.
- **Checked before sending**: touch swipes and Back in headless Chrome at several sizes; on GitHub's virtual phone
  scrolling, surf, UFC, a match, notifications on and off. UFC's fight week was simulated.
- **Not confirmed**: build 7 on the owner's tablet, a notification arriving on it, and that build 4 is off every track
  (Play Console, App bundle explorer, version 4).

While it's in review:

- Sending other changes in the Play Console can restart the review.
- The reviewer uses the live API: don't break it for build 7.
- A push to `mobile-app` starts build 8, so don't push there just for notes: `master` has the current ones.
- If managed publishing is still off, it goes live by itself once approved:
  https://play.google.com/store/apps/details?id=br.com.brjogando.app stops being a 404. Nothing by 2026-12-24: suggest
  Play Console support to the owner.
- If it's rejected again: ask for the issue's details and the version code they name.

**Pushed to `master` on 2026-12-17 (owner asked), which deploys the site; none of it is a new build of the app:**

- Build 7's code. On the site it only means that a failed refresh no longer closes the surf modal.
- **Chat in the surf modal, site only** (`CLAUDE.md`, "Surf"), and that modal's dark background.
- **The surf modal's X stays in reach while scrolling**: sticky, with the chat sticking under it. The app gets this
  with build 8, for screens wider than 1280 px (narrower ones have had it since build 7).

Tried on a production build without keys: the chat between two visitors, the X at every scroll position in Chrome and
in macOS's WebKit, and the app's build (scroll, Back, X). Not tried on a real phone.

Open, found while making build 7:

- The site's modals still have Vuetify's close-on-back, which in the app left a second copy of the page in the history.
  Not checked on the site.
- The store listing and the content rating were written for esports only; UFC is a combat sport. The WSL and UFC
  names in a store app are a risk of complaints (the owner was told before sending).

## As of 2026-12-16

Build 6 works on the owner's tablet. Apple's review of the account is still running.

**Built on 2026-12-16 and pushed to `master` that evening:**

- **Icons are inline SVG**, both icon fonts gone: `app/utils/mdiIcons.js` and `faIcons.js` list what's used;
  `tests/icons.test.mjs` fails on a missing one.
- **`/llms.txt`** (`server/seo/llms.js`) and a real **FAQ** at `/institutional/questions` (FAQPage JSON-LD, in the sitemap).
- **No JSON endpoint for agents, dropped from the plan**: PandaScore's terms (clauses 6.3 and 6.4, read 2026-12-16) allow
  its data only on our own site, credited "Source: PandaScore", and no raw data passed on. start.gg's are reported to
  restrict redistribution (a search excerpt; their page didn't load), so `llms.txt` has no fighting-game matches.
- **Slim answers**: `/api/matches`, `/api/matches/<id>`, `/api/rosters` and so the pages' HTML carry only the fields
  screens read (`server/live/slim.js`). **A new field used in the browser must be added there.** Builds 4, 5 and 6 of
  the app were compared before and after.
- **Footer**: "Source: PandaScore" (its words; don't translate them). In the app's Settings since build 7.
- **`/api` answers only our pages and the app** (`server/middleware/api-guard.js`): a plain curl gets 403, so to try
  a route use `curl -H 'Sec-Fetch-Site: same-origin' …`. The Docker and Coolify health check is the one exception.
- **With the owner**: a review of the data providers' terms. Ask before adding public data routes.
- **Surf, where to watch** (`shared/utils/surfWatch.js`): ge tv (free, Brazil only, some events: add each to `ON_GE_TV`),
  WSL's YouTube (free; some 2026 finals days blocked in Brazil), sportv 3 and Globoplay (paid). Check again in March.
- **Surf's last day** now lasts until midnight in Hawaii (`surfEventState`): it was over at 14:00 there.

**UFC, pushed and live since 2026-12-16, 21:32** (owner: strip C on desktop and A on phones, both with the venue, and
the Arena modal, with chat):

- `server/ufc/`: cards, results and who's Brazilian from **Wikipedia's API** (CC BY-SA: keep the credit and links),
  start times and the main event's winner from **UFCalendar** (`UFCALENDAR_API_KEY`, free plan: **100 requests a
  month**, shared by production and development; `budget.js` decides, never call it from a route or by hand in a loop).
  Never ufc.com: its terms forbid scraping and databases. No UFC logo, posters or photos.
- `/ufc` lists every event with a Brazilian; `/ufc/<key>` is one; `?ufc=<key>` the modal; chat room `ufc:<page id>`.
  The home strip shows from 6 days before to 18 hours after the main card. No card among upcoming matches.
- To see the strip outside fight week, in development: `/?ufc-demo=upcoming|live|over`, optionally `:<key>`.
- Not seen yet on a real fight night: the first is 2027-01-16. Look for `[ufc]` in the log.

After deploying: open `/llms.txt`, ask for indexing of the FAQ in Search Console, submit the sitemap in Bing.

## As of 2026-12-15

**Notifications work on a real device** (the owner's Android 10 tablet): a match notification and the admin's test both
arrived. `/admin` lists the registered phones with a test button each (see `CLAUDE.md`, "Phone app").

Next:

1. The app: see "Start here".
2. **LoL live data** (lolesports.com's undocumented feed) has never seen a live match: the first is the LEC on
   2027-01-15, 16:00 UTC (13:00 Brasília). If the modal shows no live data then, look for `[lol]` in the log.
3. **Surf** reads worldsurfleague.com (the owner's decision, against their terms; limits in `CLAUDE.md`, "Surf"). After
   each deploy the job reads the schedule, the open event and the 2026 season's past events (one a minute). If WSL
   changes its pages the log says `[surf] … no heats read`; if they put up bot protection or ask, stop.
4. After approval: `assetlinks.json` (`MOBILE.md`, "To do").

**New features: website first, the app later** (owner). Still on the plan: highlights from official YouTube channels;
weekly summary of followed teams and "add to calendar"; other sports with Brazilians (surf was the first).

Waiting on others: Google's review of build 7; Apple's review of the developer account. With the owner: the contato@brjogando.com.br
mailbox (the terms, the privacy policy and the store page all point to it), the keys (`~/BRjogando-android-key` and the
Firebase file in Downloads) into the password manager. Dev servers: `npm run dev` (site, 3000) was left running;
`npm run app:dev` in `../BRjogandoV3-app` (app, 3200) was stopped.

## Where things stand (2026-12-17)

- **Branch `master`**: live up to `d77a550` (2026-12-16); later commits are local (see "Start here"). `mobile-app` (`../BRjogandoV3-app`)
  is pushed (last: `66f22bc`, build 7). A push to `master` reaches production by
  itself (seen on 2026-12-13: about 5 minutes). Production needs `TWITCH_API_KEY`, `KICK_API_KEY` and
  `YOUTUBE_API_KEY` in Coolify (the owner added them) for viewer counts; without them the counts
  simply don't show. The repository asks for
  pull requests on `master`, and the owner's account bypasses that.
- **Production** runs on a VPS with Coolify, one Docker container, behind Cloudflare through a
  Cloudflare Tunnel (`DEPLOY_GUIDE.md`). It's live at https://brjogando.com.br. The Lighthouse
  report below was taken before the last push (on the `00ef025` code).
- **Locally**: `npm run dev` on http://localhost:3000 (phones on the same Wi-Fi:
  http://192.168.0.142:3000; the Mac's address can change). The PandaScore token comes from
  `API_PANDASCORE_TOKEN` in the owner's `~/.zshrc`. `.data/chat.sqlite` holds the owner's own test
  data; agents' test users and messages were deleted after each test.

## Open items (all sessions)

To check or decide:

- **Surf from WSL against their terms** (owner's choice, 2026-12-15): a lawyer's view was suggested (with the predictions
  prizes question). Paid alternatives seen: ALT Sports Data (WSL's partner, betting), DataSportsGroup (quote only).
- **WSL writes some names without accents** ("Joao Chianca"); shown as WSL writes them.
- **Dota games of small leagues** are found only if one of their games was seen live (`.data/live/dota-seen.json`).

- **On the server: `NUXT_CHAT_CLIENT_IP_HEADER` must be `cf-connecting-ip`** (the owner wasn't sure).
  Without it, every chat message and X post records the tunnel's address, flags are wrong, and rate
  limits treat everyone as one visitor. `DEPLOY_GUIDE.md` section 5 shows how to verify.
- **Cookie consent**: Google Analytics loads without asking; Brazil's data protection authority
  recommends consent for analytics cookies. A banner was offered, not built.
- **Privacy policy**: create the contato@brjogando.com.br mailbox, and have the text reviewed by
  someone with legal background. It now also covers Cloudflare and bookmarks; agents wrote that text.
- **"Brazilian" is broad**: one Brazilian player makes a team Brazilian (G2 Valorant shows a flag).
  "Mostly Brazilian" would need roster counts in `server/live/brazil.js`.
- **Call of Duty** matches come in but aren't a featured game (no game card, no picker entry). Every
  game PandaScore lists has card art now; the sources are in `design/source-images/` (not in git).
  EA FC is PandaScore's `fifa` ("EA Sports FC"): no upcoming matches (latest 26 July 2026);
  they'll appear by themselves when scheduled.
- **The upcoming grid and the live matches** use different card styles now (Big cards vs the new
  board); worth a look at whether the upcoming section should follow.
- **Dust2 images** come from HLTV's CDN behind a Cloudflare bot check; whether real visitors are
  blocked was never confirmed.
- **Bottom banner** image is low resolution; left for later by the owner.

Engineering:

- Dark theme: black team logos (FURIA, Spirit…) are hard to see on dark rows (live list, agenda,
  ticket-like surfaces). A light backdrop behind logos in dark mode hasn't been tried.
- The icon fonts are gone (2026-12-16). The next size wins: Poppins as WOFF2, the phone-sized hero, the image proxy.
- PandaScore sometimes leaves out bracket links and records walkovers as "canceled" with a winner;
  `useRoad` works around both, but odd brackets can show a team as "still standing" too long.
- Nuxt wants `"type": "module"` in `package.json`; nothing blocks it any more (check build and dev).
- Fonts sit in `app/assets/style/assets/fonts/` (doubled `assets/`); flattening means updating
  `main.scss`.
- The lineups accordion doesn't remember being folded.
- `ROADMAP.md` lists things that are done; it needs a pass.
- Per-player and per-game statistics need a paid PandaScore plan (player card, past-match modal).
- Share images (`/og/match/<id>.png`) draw only matches in the live lists; archived matches and
  game pages use the generic image.
- `cards/Medium.vue` (the old live carousel card) was deleted; `v-slide-group` is no longer used on
  the home page.

## Session of 2026-12-15

Everything below is pushed (`master` up to `588e53f`, `mobile-app` up to `4bcf5ab`). Details and rules in `CLAUDE.md`.

- **Dota 2 live from Valve** (`STEAM_API_KEY`, in Coolify and `~/.zshrc`): `GetLiveLeagueGames` gives each player's
  numbers, the bans and the net-worth lead, and has games OpenDota misses; a long broadcast delay (up to 15 min) made
  readings look stale at first (fixed: staleness counts from Valve's answer). Smaller leagues' finished games found
  through Valve's league history (`GetMatchHistory`), checked on OpenDota by length.
- **League of Legends live** from lolesports.com's API and feed (undocumented; owner's choice): tested on the 2026 Worlds
  final's recorded frames, not on a live match yet (the season resumes 2027-01-15).
- **Team pages moved to `/times/<game>/<team>`** (`/times/cs2/furia`), `/times/<game>` lists a game's teams, old
  addresses redirect (301). Names lose "Esports", "Gaming", a leading "Team".
- **Search Console**: the nested tournament event lacked startDate and location; now complete or left out.
  `/sitemap.html` shows the sitemap to people; `sitemap.xml` shows its tags again through a CSS stylesheet (Chrome
  dropped XSLT, and with it its XML tree view, in November 2026).
- **Surf (WSL Championship Tour)**, option B of three mock-ups: strip above the home page's filters while an event is
  on, event cards in the upcoming list, `/surfe/<event>` pages and a modal (`?surfe=`). Brazilian women included
  (Luana Silva); seeded surfers and bracket heats are read from each heat's own header.
- **Home page upcoming list: only the next 72 hours** (cards, agenda, game card counts, surf events).
- **Phone app**: the touch-scroll bug found on the tablet and fixed (builds 5 and 6, above); the question at the first
  save; `/admin` lists phones with a test each, and has a PT/EN switch.
- Fighting games checked: working locally and in production (start.gg token replaced by the owner). No match upcoming:
  Evo Singapore (2027-01-15) is the next event.
- Steam key: Dota only; CS2 has no such data in Valve's API (its pro matches run on organisers' servers).

## SEO and AI visibility (audit and plan, end of 2026-12-11)

Step 1 (quick wins) is built; the rest isn't yet. It's the audit of the live site (as Googlebot sees it), the owner's
decisions, and the plan, in the order to do it.

### Audit findings (live site, `00ef025` code)

Critical:
- **The matches aren't in the server's HTML.** Live and upcoming lists load in the browser after the
  page arrives (`onBeforeMount` in `pages/index.vue`); the HTML has 240 visible words and about 100
  skeleton placeholders. The match modal isn't in the HTML either. So `/partida/<id>` → `/?match=<id>`
  is the home page with only the title and description changed: a duplicate to Google, and empty to
  AI crawlers, which don't run JavaScript.
- **Portuguese is invisible to search.** The language is a cookie on the same address. Crawlers have
  no cookie, so only English is indexed (`<html lang="en">`), with no hreflang tags.
- **Pages without a `<title>` or description**: about, games, cronogram, questions, terms, contact,
  support, profile. Only privacy, admin and chat set one; `app.vue` has no title template.
- **`/esports/<anything>` answers 500**: `pages/esports/[esport].vue` is a leftover stub (uses `this`
  in `<script setup>`). Delete it.
- **`/partida/<id>` declares itself canonical but 301-redirects** to `/?match=<id>`.

High / medium / low:
- No `sitemap.xml`. robots.txt is only Cloudflare's managed comment block (no rules, no sitemap line);
  the app ships none.
- Home title is just "BRjogando"; description is the slogan.
- No structured data (JSON-LD).
- `/chat` (detached chat window) is indexable; `/admin` is correctly `noindex`.
- Match cards are buttons that open a modal, not links: crawlers and AI agents can't follow them to a
  match page. Cards should be `<a href="/partida/<id>">` that open the modal on click.
- Games only exist as `/?game=cs-go#…` filters; no landing page per game.
- No HSTS header: enable in Cloudflare → SSL/TLS → Edge Certificates (max-age 1 month at first,
  include subdomains on, preload off, no-sniff on). Owner's to do.
- The 404 page is Nuxt's default ("Page not found | Nuxt").
- Fine: HTTPS and `http`/`www` redirects, Brotli, viewport, one `<h1>` and a sensible heading order,
  decorative images with `alt=""`, Open Graph/X tags, real 404 statuses.
- Not measured: Core Web Vitals (run PageSpeed Insights after pushing; TTFB was 0.72s uncached from
  here) and Search Console (no access).

### Decisions

- **Languages: Portuguese is the default** (owner, 2026-12-11). `/` serves Portuguese, `/en/…` serves
  English (`@nuxtjs/i18n` strategy `prefix_except_default`, `defaultLocale: "pt-BR"`), with hreflang
  alternates and `x-default` → Portuguese.
  - The header switch moves to the other language's address instead of setting a cookie.
  - The share links' `?lang=pt-BR` becomes simply the Portuguese address.
  - `usePageSeo`'s tag-language logic simplifies to the route's locale.
  - Do this before building new public pages, so they launch at their final addresses.
- **Match archive ("factory")**: owner's idea, agreed. Every match keeps a permanent page after it
  leaves the home page, rendered from a snapshot we saved, without calling PandaScore. The
  snapshot holds the match, final score, games, tournament, streams, the roster captured while it
  was live, and pointers to its chat and X posts. Plan:
  - a `match_snapshots` table in the existing SQLite (JSON column), written by the live job when a
    match leaves the lists; covered by backups
  - `/partida/<id>` becomes a real page (200, self-canonical, rendered on the server): live data
    while current, the snapshot afterwards, with `SportsEvent` JSON-LD
  - the server fetches rosters itself shortly before start for matches we care about (Brazilian, S-tier),
    within the PandaScore budget; otherwise lineups only exist if a visitor opened the match
  - snapshot everything, **index only matches with substance** (a Brazilian team, chat activity,
    X posts, a captured lineup); `noindex` the rest and keep them out of the sitemap. Thin
    auto-generated pages by the thousand would hurt the whole site.
  - snapshots never include chat senders' IP, device or browser (those keep their 12-month cleanup);
    indexed chat needs moderation and a line in the privacy policy
  - PandaScore's terms: not checked, by the owner's decision ("the data is ours from the moment they
    sent it")
  - built 2026-12-11 (step 4 below); differences from this plan: snapshots are written when a
    match ends, not when it leaves the lists; chat activity doesn't count toward indexing (chat
    isn't on the page)
  - then hubs: game pages (`/jogos/cs2`) with live, upcoming, recent and the archive, replacing the
    `/esports` stub; later team pages (`/times/furia`)

### AI visibility ("agentic navigation", mentions in ChatGPT, Claude, Perplexity)

- AI crawlers aren't blocked: GPTBot, OAI-SearchBot, ClaudeBot, Claude-User and PerplexityBot all got
  200 (tested from this machine with their user agents). Confirm in Cloudflare → AI Crawl Control /
  Bots that AI bots are allowed. Optionally set content signals in Cloudflare's managed robots.txt
  (`search=yes, ai-input=yes`; `ai-train` is the owner's call).
- Most of the work overlaps with SEO, and the first item matters even more here: AI crawlers read the
  raw HTML only, so matches rendered on the server, real links, and archive pages are the base.
- Specific to AI and agents:
  - `/llms.txt`: a Markdown map of the site (what BRjogando is, key pages, how to find today's
    Brazilian matches, the public endpoints), generated by Nitro so it can list today's Brazilian
    matches
  - a small public read-only JSON endpoint for agents (e.g. today's and upcoming Brazilian matches
    with times, teams, streams), served from memory and rate-limited, linked from `/llms.txt`; an
    MCP server could come later
  - JSON-LD everywhere (`WebSite`, `Organization`, `SportsEvent`, `BreadcrumbList`, `FAQPage`)
  - self-contained answer sentences on match, team and game pages ("FURIA plays Spirit at 12:00
    BRT, PGL Major quarterfinal, live on gaules (PT)"), and a real FAQ page in Portuguese ("onde
    assistir…", "quando joga a FURIA…")
  - keep the semantic, labelled markup (one spoken label per match, real buttons and links)
- Register in **Bing Webmaster Tools** as well as Google Search Console (ChatGPT search draws on Bing's
  index), and submit the sitemap to both.
- Mentions in AI answers also come from the wider web (press, Reddit, social, Wikipedia): an editorial
  and community effort, not code.

### Lighthouse (2026-12-11, mobile, Lighthouse 13.5)

Two reports, taken by the owner. The JSON files are in the project root, not in git:
`127.0.0.1_3000-…json` (dev server) and `brjogando.com.br-…json` (live, on the `00ef025` code, before
the Vuetify change shipped).

| | Dev server | Live |
|---|---|---|
| Performance | 41 (meaningless: unbundled dev build, 26.7 MB) | **65** |
| Accessibility | 90 | 90 |
| Best Practices | 73 | 96 |
| SEO | 100 | 100 (a basic hygiene check; it doesn't see the audit issues above) |
| Agentic Browsing | 50 | 50 |

Live metrics:
- **LCP 9.8 s**: the weak one (good is ≤ 2.5 s; poor is > 4 s)
- FCP 4.1 s, TTI 13.7 s
- TBT 0 ms and CLS 0.016: excellent
- server response 340 ms; 3.3 MB downloaded

Core Web Vitals are a mobile ranking signal; LCP is the one to fix.

Why LCP is 9.8 s, biggest first:
1. **Hero image**: the LCP element on phones is the hero banner, whose background
   `public/images/home/hero.webp` is the 2,560-px export (349 KB) shown 412 px wide. It's a CSS
   background (found only after the stylesheet) without `fetchpriority=high`. Fix: phone-sized
   versions (about 40–60 KB) as an `<img>` with `fetchpriority="high"`, or a preload with
   `imagesrcset`.
2. **Fonts, 820 KB, all render-blocking**:
   - Material Design Icons, 388 KB: the whole font for a few dozen icons
   - Font Awesome solid + brands, 210 KB: a handful of icons
   - Poppins as TTF, 221 KB for three weights

   Fix: icons through Iconify (already in the project, inline SVG) instead of both icon fonts;
   Poppins as WOFF2 subset to Latin.
3. **Render-blocking CSS**: `entry.css`, 177 KB (about 860 ms), mostly icon-font classes and
   Vuetify base styles. It shrinks with item 2.
4. **Oversized images (about 750 KB to save)**:
   - team logos from PandaScore: 507 KB, 300–600 px "thumbnails" shown at about 24 px, over
     HTTP/1.1
   - HLTV news photos at 1,200 px (155 KB) for small cards
   - the desktop cards' PNG art (`assets/image/*Bg.png`, 383 KB) downloaded on phones too; WebP
     versions exist in `public/images/home/games/`

   Fix: an image proxy on our server that resizes and caches logos and news photos (Cloudflare caches
   them). It also removes the third-party cookies below. Point the cards at the WebP art so phones
   don't download it.
5. **Short cache**: `/images/**` is cached 4 hours. Give it weeks (versioned URLs when changed).
6. **Analytics**: Google Analytics is 171 KB, the biggest script after ours; the cookie-consent
   decision applies. **Cloudflare Web Analytics is on** (its beacon loads): the privacy policy names
   Cloudflare but not its analytics; mention it or switch it off.
7. Already done, now pushed: Vuetify on demand (main bundle about 290 KB → 150 KB).
8. Server response 340 ms: pages are rendered per visit. Once Portuguese has its own address (no
   cookie-dependent HTML), Cloudflare can cache pages for a few seconds.

Smaller: the upcoming list is 710 KB of JSON (50 KB compressed). Fine on the wire; slimming its
fields would ease phones later.

Accessibility and agentic findings (both reports):
- **Dark-mode switch** (Vuetify `v-switch` in the header) has no label. It fails Accessibility
  ("label") and is the one failure in Agentic Browsing ("accessibility tree"). Name it.
- **No `<main>` landmark**: wrap the page content in `layouts/default.vue`.
- **Contrast**: `--brj-fog` (#b3b3b3) for dates and leagues in Recent matches (2.1:1 on white) and the
  news cards (1.7:1 on light grey); needs 4.5:1 (`--brj-smoke` #666 passes on white).
- **Spoken labels that don't contain the visible text** (12; WCAG 2.5.3, voice control):
  - the phone live list rows say "Team Spirit versus LGD Gaming…" while showing "TS"/"LGD" (added
    on 2026-12-11)
  - the game picker is spoken as "Game" but shows "Game · All games"
  - the language button is spoken as "Mudar para português" but shows "PT"

  Labels should start with what's visible, e.g. "TS 0–0 LGD, Team Spirit versus LGD Gaming, live…".
- Header logo `Logo-Branca.png` is 154×50, low for dense screens: an SVG would be best.
- Third-party cookies: images embedded from HLTV's CDN set Google ad cookies (`__gads`, `__gpi`,
  `__eoi`) and Cloudflare's `_cfuvid`; Mais Esports sets `_scor_uid`; PandaScore's CDN sets `_cfuvid`.
  The live run didn't flag it, but the cookies are set. The privacy policy only says those sites "can
  see your IP". The image proxy (item 4) fixes it; otherwise update the policy.
- Agentic Browsing also checks `llms.txt` (planned) and **WebMCP**, a new Chrome API that lets a
  page offer actions to AI agents: find a team's matches, open a match, bookmark, chat. It's worth
  adding after `llms.txt`. `ai-catalog.json` (Agentic Resource Discovery) is too early to bother with.

### Order of work

0. Performance and accessibility first (they help Google, people and agents):
   - run PageSpeed Insights on the live site now that the Vuetify change is pushed (it also shows
     real-user data once there is enough traffic)
   - phone-sized hero with high priority
   - icons through Iconify instead of the two icon fonts; Poppins as WOFF2
   - the image proxy with resizing (also removes the third-party cookies); WebP card art not
     downloaded on phones
   - long cache for `/images/**`
   - quick accessibility fixes: switch label, `<main>`, contrast, spoken labels starting with the
     visible text
   - decide on analytics: consent, and Cloudflare Web Analytics in the privacy policy

   Estimate (not measured): the hero and fonts alone should bring LCP from 9.8 s to about 3 s, and
   with the images, under 2.5 s. Re-measure after each step.
1. Quick wins: **done and pushed (2026-12-11)**, except HSTS (owner):
   - title template in `app.vue` (pages give their own name; "· BRjogando" is appended); home title
     and description rewritten with keywords (`seo.homeTitle`, `seo.description`, both languages)
   - institutional pages get a title through `useSimplePageSeo`; the "Coming soon" placeholders are
     `noindex` until they have content (drop the flag and add them to the sitemap then)
   - `/esports` deleted (404 now); `/chat` is `noindex, nofollow`
   - `server/routes/robots.txt.js` (allows everything on purpose; see its comment) and
     `server/routes/sitemap.xml.js` (home and privacy only, for now)
   - home JSON-LD (`Organization` + `WebSite`) in `usePageSeo`; no `sameAs` yet (no social profiles)
   - `app/error.vue`: our own 404/error page (`noindex`), replacing Nuxt's default
   - still open: `/partida/<id>` canonical vs redirect (step 3)
2. Portuguese-default i18n with hreflang: **done and pushed (2026-12-11).** `/` is Portuguese,
   `/en/…` English; canonical + hreflang on every page (`useAlternateLinks`); sitemap lists both with
   alternates; the header switch is a link (plus the cookie); the cookie redirects only on the first
   server render; share links are `/partida/<id>` or `/en/partida/<id>`; `plugins/locale.js` removed
   (it also migrated a pre-SSR localStorage choice, no longer worth keeping). Visitors without the
   cookie who used to get English now get Portuguese. Also: square logo `public/logo.svg` and
   `logo-512.png` (in the home JSON-LD). Not done: Cloudflare page caching (Lighthouse item 8),
   now possible since the HTML depends on the address, not a cookie; the cache rule must bypass
   requests carrying `brjogando-locale`, or the cookie redirect stops working.
   Owner: HSTS enabled; registering Search Console and Bing Webmaster Tools.
3. Lists rendered on the server; cards as real links; `/partida/<id>` as a real page: **done and
   pushed (2026-12-11).** Later the same day the match page stopped opening the modal by itself:
   visitors see the page, its button opens the modal, closing returns to the page. See "Server rendering and match pages" in `CLAUDE.md`. Checked
   with headless Chrome on desktop, phone and a non-Brazilian time zone: no hydration warnings, cards
   open the modal. Notes:
   - home HTML went from ~240 words to the real lists (live, 24 upcoming, recent); the server
     guesses phone or laptop from the User-Agent, so the first paint usually has the right layout
   - match pages: 200 for any id PandaScore knows (unknown ids 404, remembered 10 min); a page for a
     match outside the lists and the archive costs one PandaScore call, once (it's archived then)
   - round names are only partly translated in places ("Lower bracket quartas de final 1"): that's
     `shared/utils/rounds.js`, unchanged
   - the old `/partida/<id>` → `/?match=<id>` redirect is gone; `/?match=<id>` still works and is
     canonical to `/partida/<id>`
4. Match archive and indexing rule: **done and pushed (2026-12-11).** See "Match archive" in
   `CLAUDE.md`. Migration 9 adds `match_snapshots`; the boot archives the saved past list, so the
   archive starts with the current results (~110 in dev after one refresh, ~1.15 KB each; roughly 0.5 MB a day,
   ~150 MB a year, in the backups too). Match pages now also show the squads and the X posts.
   Checked: squads loaded after a match ended are added to its snapshot at the next refresh; an
   archived old match renders with no PandaScore call, the modal opens over it, no
   hydration warnings (desktop, phone), noindex for a match without substance, sitemap entries.
   Notes:
   - the modal's lineups (pre-existing) take the first five active players; PandaScore counts
     coaches as active players, so a five-man team with a coach can lose a player there. The page
     lists the whole active squad instead
   - share images (`/og/match/<id>.png`) still draw only matches in the live lists; archived
     matches get the generic image. Could read the archive too (no PandaScore cost, same CPU limits)
   - chat on match pages, and chat activity as an indexing signal: later, with moderation and a
     privacy policy line
5. Game hub pages: **done and pushed (2026-12-11)**, `/jogos` and `/jogos/<game>` (see "Game
   pages" in `CLAUDE.md`). Next: team pages.
6. `/llms.txt` and FAQ content: **built 2026-12-16**. The agents' endpoint: dropped (PandaScore's terms, see "Start
   here"). Still open: Bing Webmaster Tools; then WebMCP tools.

## Follow teams (2026-12-12), step 1 of the app plan

Committed and pushed. "Follow" under each side in the match modal and on `/partida/<id>`
(`FollowButton.vue`). Following saves every match of the team automatically (see `CLAUDE.md`,
Privacy); removing one match's bookmark sticks and doesn't unfollow. The followed teams are listed under
the home page's filters while "Salvos" is on, each with a remove button (`home/FollowedTeams.vue`).
Browser only, no account, no server part.

Fixed on the way: bookmarks could be cleaned up against the server's partial upcoming list or an empty one
after a failed request; now only against whole lists (`hasFullLists`), checked twice 30 s apart.

The rest of the app plan was built the same night: see the session of 2026-12-12 (night).

## Session of 2026-12-12 (night): the phone app

Details in `MOBILE.md` and in `CLAUDE.md` ("Phone app", "Notifications of the phone app").

- **The app**: Capacitor 8, the same code built with `BRJ_APP=1`, its own screens and tabs, no chat, no X post form.
- **Notifications**: server in `server/push/` (tests: `npm test`), Firebase for both phones, three switches in the app.
- **Cloud build**: GitHub Actions builds, signs and tries the app on a virtual phone; no Android Studio on the Mac.
- **Icon, opening screen, store listing**; EA FC and StarCraft II art replaced because of rights.
- Merged into `master` (`c73d6fd`), pushed and live: `PUT /api/push/device` answers on the site.

## Session of 2026-12-12: phone motion, filters, logos

Committed and pushed, with the session below.

- **Motion**: the match modal's sections animate (`modals/MatchSection.vue` replaced `<details>`);
  full-screen modals on phones slide up; the dark theme's scrim fades. Measured in Playwright's WebKit
  as an iPhone, not on a real one by an agent.
- **Toasts** no longer darken the page in the dark theme, and switching themes no longer moves it.
- **"Reset filters"** beside the filters while one is on; it replaced "Show all games".
- **Upcoming cards**: bigger team logos and slugs; long names end in an ellipsis on phones too.
- **Match modal**: the league's logo in the strip, between the tier and the stage (PandaScore has it for
  about two thirds of the matches, and none for organisers); long channel names end in an ellipsis.
- **Teams without a logo**: a flag from their players' nationality, else initials (see `CLAUDE.md`).
- **Nothing live**: the live section isn't shown, on the home page and on game pages.
- **Game icons** are bundled; the site used to fetch them from Iconify, which the privacy policy didn't
  mention. Overwatch has no icon in any set, so it shows the generic controller.
- **Phone app** started on the branch `mobile-app` (worktree `../BRjogandoV3-app`): see `MOBILE.md` there.

## Session of 2026-12-11 (late night): live cards, game art, Arena of Valor

- **Live board**: cards keep their size whatever the number of matches, few are centered; the game's
  colour strip is at the bottom of the tiles; the spotlight's art is anchored to the top. The owner
  dislikes colour strips on the left of cards; the phone list, recent results and game pages keep
  theirs (owner's choice).
- **Upcoming cards**: the stage band no longer covers the game's logo; every game PandaScore lists has
  art with a white logo.
- **Arena of Valor** is told apart from Honor of Kings by league (`server/live/game.js`).
- **Hero**: Rocket League replaced Overwatch 2 in the game cards and got a game page; Overwatch 2
  keeps its page and menu entry (`hero: false`).
- **Rights to the art**: images come from Steam, Google Play and Blizzard's site, logos mostly from Wikimedia; publishers'
  terms weren't checked. The two riskiest were replaced on 2026-12-12 (EA FC's players by our own drawing, StarCraft II's
  non-commercial vector by the public-domain wordmark). Still open: whether the site should say "Honor of Kings" instead of
  PandaScore's "King of Glory".

## Session of 2026-12-11 (night): viewers, game pages, live matches redesign

Commits `5af6e21` (archive + viewers), `428500c` (game pages), `26b87f9` (live matches), all pushed.

- **Viewer counts** from Twitch, Kick and YouTube (`server/live/viewers.js`, `/api/viewers`,
  `useViewers`): on live cards and rows, per stream and in total in the modal. Live matches are
  ordered S-tier first, then by audience. The owner created a Confidential Twitch app, a Kick app
  and a YouTube Data API key; all three are in `~/.zshrc` and Coolify.
- **Game pages** `/jogos` and `/jogos/<game>` with live, upcoming and recent results (archive),
  answer sentences, JSON-LD and sitemap entries; the header's "Jogos" menu leads there.
- **Small UI**: toast with undo when bookmarking; white live bookmark ribbon (yellow when on);
  expand transition on the phone live list; bigger, bolder game pill on share images; "Notícias
  Recentes"; the motion rule added to `CLAUDE.md`.
- **Match page**: shows the page, not an automatic modal (it used to open the modal and close to
  the home page).
- **Black strip** instead of the LoL image for games without art on upcoming cards.
- **Live matches redesign**: five options were built on a temporary lab page; the owner chose the
  "featured match + grid" for desktop and the "live board" for phones (see `CLAUDE.md`). Both show
  the Brazilian flag, tier, audience, game x/y of the series and a direct watch link. The lab page
  was deleted.
- Checked in headless Chrome (desktop 1366 and 1920, phone): no hydration warnings, no console
  errors, no horizontal scroll; tiles, spotlight and rows open the modal; bookmarks don't.
- Dev notes: SCSS `//` comments caused repeated false CssSyntaxErrors (converted to `/* */`); a
  stale service worker from another project made a page reload in a loop in the owner's Chrome.

## Session of 2026-12-11, at a glance

In order: tested the free PandaScore endpoints → Brazilian teams found automatically, live lists
served by Nitro with polling → road to the title → share previews (Open Graph) with generated
images → Netlify removed, Docker image, deployed by the owner on Coolify behind a Cloudflare Tunnel
→ phone redesign of the home page (game picker, live list, agenda) and the match modal (chat
placement, chat layer, grouped streams) → chat fixes (iOS zoom, shared rooms) → Vuetify on demand →
bookmarks. Details below.

## Session of 2026-12-11 (after deploy): mobile layout

- The live carousel puts S-tier matches first; the rest keep their order.
- Phones:
  - no scrollbars on the page or in the full-screen modal (touch scrolling)
  - the modal's tournament facts wrap onto two lines instead of scrolling sideways, which hid the
    last ones
- Mobile game picker: the owner chose **button + dropdown** (`HomeGamePickerDropdown` in the hero, at
  960 px and below; the big game cards stay on desktop). The menu option was deleted.
- Mobile header: scrolls away with the page (it was fixed), and the menu icon is white in light theme
  too (it was invisible).
- Mobile order: live, upcoming (with "Load more"), chat, recent results, news. "Load more" now sits
  inside the upcoming grid; rows take their content's height, and cards keep `$card-height`.
- Live matches on phones (960 px and below): a compact scoreboard list (`components/home/live/List.vue`,
  helper `utils/liveMatch.js`), with the first 4 matches and "Show all N live matches". The S-Tier tag
  sits above the score. The desktop carousel is unchanged. Swipe cards and a featured card were
  compared and deleted.
- Phones (≤ 700 px):
  - upcoming matches in two columns, with a compact card (shorter header, teams one per line,
    170 px tall); starts with 6 cards and "Load more" adds 6
  - recent results take two lines each (league and date, then both teams with the score in the
    middle) at natural height
- Match modal streams:
  - grouped by platform as chips; YouTube video links show their language instead of "watch"
  - highlighted: a Portuguese stream for Portuguese visitors when there is one, otherwise the
    official one
- Match modal on phones:
  - the chat sits between the streams and the lineups
  - its expand button opens the chat in a layer over the modal (8px margin, rounded corners), and
    the inline spot says where it went
- Fixed: after closing the phone chat layer, sending from the modal's chat failed ("not_in_room").
  The layer's chat unmounted after the modal's chat had rejoined, and its "leave" took the socket out
  of the room. `useChat` now counts the chat components showing each room and leaves only when the
  last one goes.
- Fixed: the chat "growing wider" on phones was iOS Safari zooming into a 14px text field. Every text
  field is now at least 16px on touch screens.
- EA FC / Call of Duty: Call of Duty matches already come in (46 upcoming on 2026-12-11) but aren't
  in the featured games (picker, cards) and have no artwork. EA FC is `fifa` in PandaScore: no
  upcoming or running matches; the latest is from July 2026.
- Upcoming matches on phones (≤ 700 px): an agenda (`components/home/upcoming/Agenda.vue`, data and
  spoken labels in `utils/upcomingMatch.js`). Matches sit under day headings (Today, Tomorrow…) on a
  timeline, with the time beside each one. Each match shows its teams, then game and league, then
  its own line of tags: the stage (outlined), "★ S-Tier" and the Brazilian flag. The cards stay on
  larger screens. Minimal, brutalist, ticket and thumbnail layouts were compared and deleted. A test
  with the game art as the card's background was tried and reverted.
- Vuetify on demand (`vite-plugin-vuetify` 2.1.3): client JavaScript went from 352 KB to 252 KB
  gzipped (the main chunk from 279 to 143 KB), and CSS from 171 KB to 146 KB. Every Vuetify
  component the site uses was checked on a production build. The biggest CSS left is the icon fonts
  (Material Design Icons and Font Awesome, both complete); trimming them is a possible next step.
- The filter chips ("Brazilians only", "Bookmarked", clear game) moved above the live matches, since
  they filter both lists.
- **Bookmarks:**
  - a bookmark button on every match: desktop live and upcoming cards, the phone live list, the
    phone agenda, and the match modal's top bar
  - the "Bookmarked" chip filters both lists; it's disabled, with a hint, until something is saved
  - kept in `localStorage` only, loaded after hydration (`onNuxtReady`), and matches that are no
    longer live or upcoming are dropped automatically
  - the desktop cards are now a box with two buttons, a full-size "open" button with one spoken
    label plus the bookmark, since a button can't contain another
  - the privacy policy's "Preferences" mentions bookmarks
  - looks: a small ribbon (16px) hanging from each match's top-right corner, no background; outlined
    when off, filled green (yellow over game art) when on. The modal's bar keeps a round button like
    share and close. On the desktop live cards the S-Tier tag moved to the top left to make room.
- Dark theme: dark team logos (FURIA, Spirit) are hard to see on the list's dark rows. A light
  backdrop behind logos in dark mode was not tried yet.
- The "Não autorizado" toast seen in local screenshots is the Nuxt/Vite DevTools overlay
  (development only, in the Mac's language), not the app.

## Session of 2026-12-11 (end): deployed

- The owner deployed on the VPS with Coolify, behind Cloudflare through a Cloudflare Tunnel (SSL
  mode Full). The site answered through Cloudflare's São Paulo edge, with share tags on
  `https://brjogando.com.br`.
- `DEPLOY_GUIDE.md` was rewritten for that setup:
  - the tunnel, with no open ports and no certificates on the VPS
  - the Coolify domain as `http://…`
  - the Cloudflare settings: Rocket Loader off, WebSockets on, caching, and bot protection that can
    block link previews
  - `NUXT_CHAT_CLIENT_IP_HEADER=cf-connecting-ip`
- The privacy policy now lists Cloudflare (sharing, legal basis; `UPDATED_AT` 2026-12-11).
- **To check on the server**: `NUXT_CHAT_CLIENT_IP_HEADER` must be `cf-connecting-ip`. The owner
  wasn't sure what's set. If it's missing or `x-forwarded-for`, chat messages and X posts record the
  tunnel's internal address instead of visitors' IPs, flags are wrong, and rate limits treat everyone
  as one visitor. The guide's section 5 shows how to verify it.

## Session of 2026-12-11 (later): off Netlify, ready for a VPS with Coolify

- Netlify removed: `netlify.toml`, the empty `netlify/` folder, the `dev:netlify` script, and the unused
  `@netlify/functions`, `node-fetch` and `axios`. `playwright-core` moved to dev dependencies.
  `npm run dev` now serves everything on port 3000 (token in the shell or a local `.env`).
- `.env.example` deleted at the owner's request: the variables live in `DEPLOY_GUIDE.md` (and the
  tables in `README.md` and `CLAUDE.md`). Production sets them in Coolify.
- `Dockerfile` (two stages; npm 11 because the lock file is written by npm 11; runtime runs as `node`,
  health check on `/api/matches`), `.dockerignore`, and `deploy/backup.mjs` (SQLite `VACUUM INTO`
  from inside the container, for a Coolify Scheduled Task).
- `DEPLOY_GUIDE.md`: Coolify step by step (Dockerfile build pack, port 3000, no port mapping,
  persistent storage on `/app/.data`, health check, runtime-only env vars, backups and restore).
- Tested locally:
  - the image builds
  - the container serves pages, the API, share images and the chat WebSocket
  - it discovers the Brazilian ids, keeps data on the volume, reports healthy, and keeps `/admin`
    locked without a token
  - the backup task, and the restore procedure from the guide
- A compose file with Caddy was built and tested first, then dropped when the owner chose Coolify,
  whose proxy does that job.
- The local link to the Netlify site (`.netlify/`) was removed too, so `netlify env:get` no longer
  finds the token here. Put the token in your shell or a local `.env` to run the dev server.

## Session of 2026-12-11: live data from PandaScore's free plan

The owner asked which free PandaScore endpoints could add data (the docs contradict themselves, so
about 25 endpoints were tested with the real token; results are in `CLAUDE.md`), then chose:

1. **Brazilian teams found automatically.** Before this, the Netlify function returned PandaScore's
   first 50 matches worldwide; its Brazil filter was commented out and the hand-kept id files went
   unused. Now `server/live/brazil.js` reads every BR player (about 2,400) and every BR-located team
   (about 800) once a day, giving about 890 teams. `server/live/matches.js` keeps **every** upcoming match
   (about 220), every running one and recent results in memory, and flags `match.brazilian`. The Netlify
   functions and `helpers/*_ids.txt` were deleted; lists, single matches and rosters are Nitro routes.
2. **Live updates.** The server polls `/matches?sort=-modified_at` every 30 s while something is
   live (90 s otherwise) and merges the changes. `/changes` was tested and rejected: it lags behind
   and only filters by type. The browser refreshes from `/api/matches` every 20 s (live) or 60 s
   (others), sending its list version so unchanged lists come back as `{ unchanged: true }`.
   Every PandaScore call now goes through `server/utils/pandascore.js` (50/min, 900/h together).
3. **Road to the title**, three candidates on **/a** (bracket), **/b** (path to the final), **/c**
   (round by round). Pick a match on the page and the modal opens with that design under the lineups.
   It works for brackets (single and double elimination) and group stages (standings with wins and
   losses). Outside /a /b /c the section is hidden until the owner picks one.
4. **Small wins**:
   - a "Rescheduled" badge on cards when a match moved 30 minutes or more, with the original time
     in the modal
   - "Won by forfeit" and "Draw" in the modal, and W.O. in recent results
   - a +1 chip for the team with a map advantage
   - scores matched by team id, not list order
   - the recent-results panel keeps 5 rows, Brazilian results first
   - "upcoming" matches more than 12 hours past their start are hidden

Checked in headless Chrome: all three options on the PGL Major playoffs (single elimination), ESEA
Advanced (double elimination) and Red Bull Home Ground (groups), on desktop in light and dark and on
a 390 px phone; the home page and the modal with no console errors except the known HLTV image block.

Open from this session:

- ~~Pick a road design.~~ The owner chose C (round by round), as an accordion under the X posts.
  A and B and the comparison pages were deleted. In the same pass:
  - round chips and stages became carousels with arrows
  - logos are held in their tiles
  - the stage dot's glow is no longer cut
  - the organisation's flag is back on the modal crests
  - player flags show on the cards for one-on-one games
  - head-to-head works for StarCraft (it asked `/teams/<player id>`, which answers 404)
  - scores read `player_id` (one-on-one scores showed 0)
  - phones no longer scroll the modal sideways (match boxes and player tiles were 18 px too wide)
- Then:
  - every section of the modal's left column became an accordion (open at first; the road to the
    title starts closed), with chevrons pointing up/down
  - a "Today" tag on road matches still to be played today
  - the host country (flag and name) in the lower third for LAN events; PandaScore has no city
- Then:
  - the "Today" tag became solid yellow
  - share tags: the home page had a relative `og:image` (crawlers ignore those), and match links had
    no tags of their own. Now `/partida/<id>` shows the match's title, description and a generated
    1200×630 image (`/og/match/<id>.png`), in English or Portuguese.
  - new dependencies `satori@0.63.2` and `@resvg/resvg-js@2.6.2`. resvg-js is a native binary, so
    the production server installs its own build.
  - production needs `NUXT_PUBLIC_SITE_URL=https://brjogando.com.br`
  - defenses on the public image route: only listed matches are drawn (others get the generic
    logo), one drawing at a time, 6 new drawings per visitor per minute, 100 images kept. Unknown
    match ids are remembered for 10 minutes, so made-up ids don't spend PandaScore requests.
  - a shared link to a match that has left our lists (an older result) shows the generic image
  - share-tag language: the share button adds the sharer's language to the link (`?lang=pt-BR`);
    otherwise Accept-Language, then English. Visitor language or GeoLite2 can't work: previews are
    fetched by the apps' servers. The `?lang` only sets the tags; the page itself still follows the
    visitor's own choice.
  - the match image lost its green and yellow stripe, and the logos are bigger. The home image is
    the logo on black (`public/og-home.png`).
  - to test for real once deployed: the Facebook Sharing Debugger, X's card validator, or paste a
    link in WhatsApp. They can't reach localhost.
- **"Brazilian" is broad**: any team with one Brazilian player counts (G2 Valorant shows a flag).
  If the owner wants "mostly Brazilian" (e.g. 3 of 5 players), `brazil.js` would need roster counts.
- PandaScore sometimes leaves out bracket links (an upper-bracket loss going to the lower bracket)
  and records walkovers as "canceled" with a winner. `useRoad` works around both; odd brackets may
  still show a team as "still standing" for a little too long.
- ~~`node-fetch` and `@netlify/functions` in `package.json` are no longer used.~~ Removed.

## Session of 2026-12-10

## State at the end of that session (historical; see "Where things stand" above)

- Branch `upgrade/nuxt-4`, two commits on top of `21608e7`, **not pushed** (merged into `master` and
  pushed on 2026-12-11):
  - `4647e52` enable ssr, add news from external sites, x posts, admin panel, player and past match
    modals, and move to the nuxt 4 app/ layout
  - `649702a` redesign the match modal as a broadcast scoreboard with every detail on one page
- No pull request: the owner opens PRs only when they ask for one.
- Local database `.data/chat.sqlite` holds real test data from the owner (X posts on a few matches,
  one chat message). Test data created by agents was deleted.

## What was done, in order

1. **SSR turned on.** Vuetify in SSR mode, the Iconify `Icon` component registered on both sides, the
   language moved from localStorage to a cookie (`brjogando-locale`) so the server renders it.
2. **News section** reads Mais Esports and Dust2 Brasil sitemaps (Esports.net BR was dropped: it
   stopped publishing in November 2025). It shows 2 per site, with the outlet icon and the date beside
   the outlet name, and grows 4% on hover. Images that fail to load show the outlet icon on the brand gradient.
3. **Admin panel** `/admin`: every live and upcoming match, X posts per match (with who added them:
   nickname, IP, browser, OS, device), custom "relevant links" per match or per whole league.
4. **X posts in the modal** ("The buzz on X" / "Repercussão no X"): compact cards, a carousel from
   4 posts on, and visitors can add posts from verified accounts only. Rate limit: 5 per 10 minutes per
   IP, 30 visitor posts per match.
5. **Match modal additions**:
   - tournament badges (tier, stage, prize pool, region, LAN or online)
   - head-to-head (last 5 meetings)
   - direct Liquipedia links and the official league site
   - a share button that copies the link and shows a toast
   - a detachable chat
   - an S-tier tag on cards
6. **Stacked modals**: past match result game by game (from head-to-head), player card (profile,
   recent matches, and a chat per player) from the lineups.
7. **Tracking and privacy**: sender data on chat messages and X posts, a 12-month cleanup, and the
   LGPD privacy policy (controller "BRjogando", contact contato@brjogando.com.br, chosen by the owner).
8. **Fixes**:
   - rosters stuck loading on `?match=` links
   - a stale error overlay
   - the modal closing without its shrink animation
   - the hero image re-exported at 2560 px from the Figma original
   - the live carousel using the full window width
9. **Nuxt 4 layout**: app moved to `app/`, store to `app/stores/`, shared code to `shared/`, root
   `tsconfig.json`, Figma files and originals moved to the git-ignored `design/`, and the duplicate
   `helpers/` removed (the Netlify function now reads its own copy in development too).
10. **Match modal redesign**: two candidates were built and compared on `/a` (Arena) and `/b`
    (Matchday programme). The owner picked Arena and asked for:
    - every section visible with no tabs
    - minimalist stream rows that show the channel
    - light and dark themes
    - collapsible lineups
    - a tighter scoreboard

    Arena replaced the old modal; the rest was deleted.

## Open items from that session (the current list is at the top)

Decisions for the owner:

- ~~**Where production runs.**~~ Decided: a VPS with Coolify, one Docker container
  (`DEPLOY_GUIDE.md`). Still to do there: the env vars, persistent storage on `/app/.data`, the
  backup task, DNS, and switching off the Netlify site.
- **Cookie consent.** Google Analytics loads for every visitor without asking; Brazil's data
  protection authority recommends consent for analytics cookies. A consent banner was offered, not built.
- **Privacy policy**: create the contato@brjogando.com.br mailbox, and have the text reviewed by
  someone with legal background.
- **Dust2 images** come from HLTV's CDN behind a Cloudflare bot check. Headless browsers get
  blocked; whether real visitors do was never confirmed. If they do, consider another second source.
- **Bottom banner** image (Counter-Strike, 1366×437) is low resolution; no better source exists in
  the Figma file. The owner asked to leave it for later.

Engineering follow-ups:

- ~~The Netlify functions call PandaScore on every page load, uncached.~~ Done on 2026-12-11: lists are
  served from memory by Nitro.
- ~~`playwright-core` in dependencies.~~ Moved to dev dependencies (agents use it for screenshots).
- Fonts sit in `app/assets/style/assets/fonts/` (a doubled `assets/`); flattening means updating
  the paths in `main.scss`.
- Nuxt warns that `package.json` should declare `"type": "module"`. The Netlify functions that blocked
  it are gone, so it can be tried now (check the build and the dev server after).
- The lineups accordion doesn't remember being folded; storing the choice was offered.
- Per-player and per-game statistics need a paid PandaScore plan. If the plan changes, the player card and
  the past-match modal are the places to add them.
- `ROADMAP.md` still lists "a real-time chat room for each match" and similar items that are now
  done; it needs a pass.

## How agents worked here

- The app ran in the background with `npm run dev` (until 2026-12-11, `npm run dev:netlify` in a
  restart loop).
- UI changes were checked in headless Chrome via `playwright-core` scripts: screenshots on desktop
  (1440 px) and phone (390 px), in light and dark, plus console errors. The owner reviewed the screenshots.
- Throwaway PandaScore probe routes (`server/api/_probe`) were created to check what the free plan
  allows, and deleted right after.
