# BR Jogando

**BR Jogando** is a web app that follows Brazilian teams and players in professional esports. It lists live, upcoming and recent matches for Counter-Strike, Valorant, League of Legends, Dota 2 and Rainbow Six Siege, all in one place, in English and Portuguese.

Live site: **https://brjogando.com.br**

## Who it is for

Brazilian esports fans who want to know when their teams play next, follow live scores and find where to watch, without checking a different site for every game.

## Features

- **Live, upcoming and past matches** pulled from the [PandaScore](https://pandascore.co) API.
- **Match details modal** with the score, the date and time, team rosters and links to the live streams.
- **Liquipedia links** for the league and each team, which open the page directly when the name matches.
- **Per-game icons and artwork** so you can tell at a glance which game a match belongs to.
- **English and Portuguese**, with a language switch in the header. English is the default and the choice is remembered.
- **Dark mode** and a responsive layout for phones and desktops.

## Built with

| Layer | Technology |
|---|---|
| Framework | [Nuxt 4](https://nuxt.com) with server-side rendering, Vue 3 |
| UI | [Vuetify 3](https://vuetifyjs.com), Sass, Material Design Icons and Font Awesome (inline SVG, only the icons used) |
| State | [Pinia](https://pinia.vuejs.org) |
| i18n | `@nuxtjs/i18n`, English by default with a Portuguese (pt-BR) switch in the header |
| Backend | Nitro (Nuxt's server): APIs, Socket.IO chat, SQLite (`node:sqlite`), live match jobs |
| Data | PandaScore REST API |
| Hosting | A VPS with [Coolify](https://coolify.io), one Docker container, behind Cloudflare via a Cloudflare Tunnel ([DEPLOY_GUIDE.md](DEPLOY_GUIDE.md)) |

## How it works

The browser never talks to PandaScore directly. The Nitro server keeps the match lists in memory
and refreshes them on its own: a full refresh every 10 minutes, plus a poll of PandaScore's most
recently changed matches every 30 seconds while something is live. Visitors read those lists from
`/api/matches`, which costs no PandaScore request. Every PandaScore call shares one rate limiter
that keeps under the free plan's 60 requests per minute and 1,000 per hour.

```
Browser (Nuxt, server-rendered)
   │  /api/matches (lists, versioned), /api/matches/<id>, /api/rosters,
   │  /api/tournaments/<id>/road, /api/head-to-head, /api/players/<id>
   ▼
Nitro server ── server/live/ (lists + Brazilian teams, in memory, saved to .data/live/)
   │  server/utils/pandascore.js (shared rate limiter, caches per route)
   ▼
PandaScore API
```

## Project structure

The standard Nuxt 4 layout: the Vue app lives in `app/`, the Nitro server in `server/`, and code
used by both in `shared/`.

```
app/
  app.vue            Root component
  assets/            Styles (design tokens), images and icons bundled by Vite
  components/        Header, footer, match cards, modals (match, player, past match) and chat
  composables/       Shared logic: match modal, chat, chat windows, dark mode, language
  data/news.json     Our own articles for the news section
  layouts/           Default layout
  pages/             Home, chat window, admin panel, match links and info pages
  plugins/           Vuetify, Iconify (plus custom game logos), language, analytics
  stores/games.js    Pinia store: matches and rosters
  utils/             Game metadata and helpers used by the app
server/
  api/               News, head-to-head, players, match summaries, X posts, links, admin
  chat/              Chat database (SQLite), validation, client info
  news/              News sources and sitemap reader
  live/              Match lists, Brazilian team discovery, polling (in memory, saved to .data/live/)
  og/                Share images (Open Graph) for matches
  plugins/           Socket.IO chat, news warm-up, data retention, live match jobs
shared/utils/        Code used by both app and server (country codes, round names)
deploy/backup.mjs    Database backup, run inside the container (Coolify Scheduled Task)
Dockerfile           Production image
i18n/                English and Portuguese messages
public/              Files served as-is (favicons, game images, logos)
docs/                Design system notes
design/              Figma files and original artwork (not in git, not served)
```

## Getting started

### Requirements

- Node.js 22.22.3+ or 24.15+ (required by Nuxt 4.7)
- A free [PandaScore](https://pandascore.co) API token
- Docker, only to try the production image

### Setup

```bash
git clone https://github.com/cesarbhering/BRjogandoV3.git
cd BRjogandoV3
npm install
```

Give the server your PandaScore token: export `API_PANDASCORE_TOKEN` in your shell, or put
`API_PANDASCORE_TOKEN=…` in a local `.env` file (Nuxt reads it in development; it's git-ignored).

### Run locally

```bash
npm run dev          # http://localhost:3000
```

### Build

```bash
npm run build
npm start            # runs .output/server/index.mjs
```

Or the production image: see "Running the image without Coolify" in [DEPLOY_GUIDE.md](DEPLOY_GUIDE.md).

## Environment variables

| Name | Required | Description |
|---|---|---|
| `API_PANDASCORE_TOKEN` | Yes | PandaScore API token, read by the Nitro server |
| `NUXT_ADMIN_TOKEN` | Production | Password for `/admin` (development accepts `admin`) |
| `NUXT_PUBLIC_SITE_URL` | Production | Public address, for share links and preview images |
| `NUXT_CHAT_CLIENT_IP_HEADER` | Production | Header with the visitor's IP behind the proxy (`cf-connecting-ip` behind Cloudflare) |
| `NUXT_CHAT_DB_PATH` | No | SQLite file (default `.data/chat.sqlite`; `/app/.data/chat.sqlite` in the image) |

Never commit a `.env` file. It is already listed in `.gitignore`.

## Deployment

One Docker container on a VPS, built and run by Coolify, with persistent storage on `/app/.data`,
behind Cloudflare (a Cloudflare Tunnel; the VPS opens no web ports).
The site needs a persistent server: the chat (WebSockets, SQLite), the match lists and their polling
job all live in the Nitro process. Step by step: [DEPLOY_GUIDE.md](DEPLOY_GUIDE.md).

## Roadmap

Planned work is listed in [ROADMAP.md](ROADMAP.md).

## License

See the [LICENSE](LICENSE) file.
