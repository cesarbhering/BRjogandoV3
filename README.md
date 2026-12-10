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
| UI | [Vuetify 3](https://vuetifyjs.com), Sass, Material Design Icons, Font Awesome |
| State | [Pinia](https://pinia.vuejs.org) |
| i18n | `@nuxtjs/i18n`, English by default with a Portuguese (pt-BR) switch in the header |
| Backend | [Netlify Functions](https://docs.netlify.com/functions/overview/) on Node.js |
| Data | PandaScore REST API |
| Hosting | Netlify |

## How it works

The browser never talks to PandaScore directly. The Nuxt app calls the Netlify functions, which add the API token on the server and return only the data the page needs.

```
Browser (Nuxt, server-rendered)
   │
   ▼
/.netlify/functions/*
   ├── fetchPandaScoreMatches   live, upcoming and past matches
   └── fetchGameRosters         players of both teams in a match
   │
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
  plugins/           Socket.IO chat, news warm-up, data retention
shared/utils/        Code used by both app and server (country codes)
i18n/                English and Portuguese messages
public/              Files served as-is (favicons, game images, logos)
netlify/functions/   PandaScore functions (matches, rosters); helpers/ has the Brazilian team and player IDs
docs/                Design system notes
design/              Figma files and original artwork (not in git, not served)
```

## Getting started

### Requirements

- Node.js 22.22.3+ or 24.15+ (required by Nuxt 4.7)
- A free [PandaScore](https://pandascore.co) API token
- The [Netlify CLI](https://docs.netlify.com/cli/get-started/), to run the functions locally

### Setup

```bash
git clone https://github.com/cesarbhering/BRjogandoV3.git
cd BRjogandoV3
npm install
cp .env.example .env
```

Then open `.env` and set `API_PANDASCORE_TOKEN` to your own token.

### Run locally

```bash
# Full app, including the Netlify functions (http://localhost:8888)
npm run dev:netlify

# Front end only, without the functions (http://localhost:3000)
npm run dev
```

The match data only loads through `dev:netlify`, because the front end depends on the functions.

### Build

```bash
npm run build
npm run preview
```

## Environment variables

| Name | Required | Description |
|---|---|---|
| `API_PANDASCORE_TOKEN` | Yes | PandaScore API token used by the functions |
| `DEV` | Local only | Set to `true` when running the functions with `netlify dev` |

Never commit your `.env` file. It is already listed in `.gitignore`.

## Deployment

The site deploys to Netlify from the `master` branch. Netlify builds the Nuxt app and the functions in `netlify/functions`, as set in `netlify.toml`. Set `API_PANDASCORE_TOKEN` in the Netlify site settings, with the Functions scope enabled.

## Roadmap

Planned work is listed in [ROADMAP.md](ROADMAP.md).

## License

See the [LICENSE](LICENSE) file.
