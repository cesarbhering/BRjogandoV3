// https://nuxt.com/docs/api/configuration/nuxt-config
import { fileURLToPath } from "node:url";
import { defu } from "defu";
import vuetify, { transformAssetUrls } from "vite-plugin-vuetify";

// The phone app (docs in MOBILE.md) is the same code built another way: BRJ_APP=1 swaps the pages for
// the ones in app/mobile/, renders only in the browser, and leaves out the server. Everything that
// differs is in mobileConfig; without BRJ_APP the site's build is untouched.
const isApp = process.env.BRJ_APP === "1";
const APP_API = process.env.BRJ_APP_API || "https://brjogando.com.br";

const mobileConfig = (dev: boolean) => ({
  ssr: false,
  spaLoadingTemplate: "mobile/loading.html",
  // Apart from each other, so "app:dev" running doesn't break (or delete) what "app:build" wrote.
  buildDir: dev ? ".nuxt-app/dev" : ".nuxt-app/build",
  dir: { pages: "mobile/pages" },
  serverDir: "mobile/no-server", // doesn't exist on purpose: no chat, APIs or data jobs in the app
  devtools: { enabled: false },
  routeRules: {},
  app: {
    head: {
      htmlAttrs: { class: "brj-app" },
      // viewport-fit: the app draws behind the notch and the home bar, and pads itself (mobile/style.scss).
      viewport: "width=device-width, initial-scale=1, viewport-fit=cover",
    },
  },
  nitro: {
    output: dev ? { dir: ".nuxt-app/dev-output" } : { dir: ".output-app", publicDir: ".output-app/public" },
    prerender: { crawlLinks: false, routes: ["/"] },
    // In the browser during development the API is reached through the dev server (no CORS).
    devProxy: { "/api": { target: `${APP_API}/api`, changeOrigin: true } },
  },
  // In the app itself, requests go straight to the site (plugins/00.app-api.client.js).
  runtimeConfig: { public: { apiBase: dev ? "" : APP_API, siteUrl: "https://brjogando.com.br" } },
});

const config = defineNuxtConfig({
  // Every route scroll (hash links, the game filter) animates.
  router: { options: { scrollBehaviorType: "smooth" } },

  devtools: { enabled: true },
  ssr: true,

  // The old "Coming soon" games placeholder became the game pages (pages/jogos/).
  routeRules: {
    "/institutional/games": { redirect: { to: "/jogos", statusCode: 301 } },
    "/en/institutional/games": { redirect: { to: "/en/jogos", statusCode: 301 } },
  },

  runtimeConfig: {
    // SQLite file for the chat. Override with NUXT_CHAT_DB_PATH on the server.
    chatDbPath: ".data/chat.sqlite",
    // Header the reverse proxy puts the visitor's IP in (e.g. "x-real-ip"), used for chat flags.
    // Empty means the socket's own address. Override with NUXT_CHAT_CLIENT_IP_HEADER.
    chatClientIpHeader: "",
    // Password for /admin (adding X posts to matches). Set NUXT_ADMIN_TOKEN on the server;
    // while it is empty the admin API only works in development, with the password "admin".
    adminToken: "",
    // PandaScore token for the server (server/utils/pandascore.js). Override with NUXT_PANDASCORE_TOKEN;
    // when empty, API_PANDASCORE_TOKEN is read instead.
    pandascoreToken: "",
    // Firebase service account (its JSON file, or that in base64) for the phone app's notifications
    // (server/push/). NUXT_FIREBASE_SERVICE_ACCOUNT; while it's empty nothing is sent.
    firebaseServiceAccount: "",
    public: {
      gtagId: 'G-54X94ZFNWQ',
      // Absolute base of share links and images (og:url, og:image). Set NUXT_PUBLIC_SITE_URL in
      // production; when empty, the request's own origin is used (fine in development).
      siteUrl: "",
    }
  },

  modules: [
    "@nuxtjs/i18n",
    "@pinia/nuxt",
    // Vuetify on demand: each <v-…> component (and its CSS) is imported where a template uses it,
    // instead of registering the whole library (app/plugins/vuetify.js).
    (_options, nuxt) => {
      nuxt.hooks.hook("vite:extendConfig", (config) => {
        config.plugins ||= [];
        config.plugins.push(vuetify({ autoImport: true }));
      });
    },
  ],

  vite: {
    // Read through isApp (app/utils/platform.js): a constant, so each build drops the other's code.
    define: { __BRJ_APP__: JSON.stringify(isApp) },
    vue: {
      // Lets Vuetify components take asset paths (e.g. <v-img src="~/assets/…">) like plain tags.
      template: { transformAssetUrls },
    },
  },

  i18n: {
    vueI18n: "./i18n.config.js", // resolved from the i18n/ folder
    // Portuguese at "/", English at "/en/…": each language has its own address, so search engines
    // and AI crawlers (no cookies, no JavaScript) can index both, linked by hreflang
    // (composables/useAlternateLinks.js).
    // The app has no addresses to index: its language is a setting (plugins/app-locale.client.js).
    strategy: isApp ? "no_prefix" : "prefix_except_default",
    defaultLocale: "pt-BR",
    locales: [
      { code: "pt-BR", language: "pt-BR", name: "Português" },
      { code: "en", language: "en-US", name: "English" },
    ],
    // The language comes from the address only. Never redirect by Accept-Language: a crawler that
    // sends "en" would never see the Portuguese pages. A visitor's explicit choice (the header switch's
    // cookie) is honoured by middleware/locale-preference.global.js instead.
    detectBrowserLanguage: false,
  },

  css: [
    // Design tokens (docs/design-system.md). Loaded first so every stylesheet can use them.
    "@/assets/style/tokens.scss",
    // Display font of the match modal, served from the site itself (no request to Google Fonts).
    "@fontsource/saira-condensed/600.css",
    "@fontsource/saira-condensed/700.css",
    "@fontsource/saira-condensed/800.css",
    "vuetify/lib/styles/main.sass",
    "@mdi/font/css/materialdesignicons.min.css",
    "@fortawesome/fontawesome-free/css/all.css",
    "@/assets/style/main.scss",
  ],

  hooks: isApp
    ? {
        "app:resolve": (app) => {
          app.mainComponent = fileURLToPath(new URL("./app/mobile/App.vue", import.meta.url));
        },
        // No chat in the app: hiding it would still ship its code (and Socket.IO).
        "components:extend": (components) => {
          const chat = components.find((component) => component.pascalName === "ChatRoom");
          if (chat) chat.filePath = chat.shortPath = fileURLToPath(new URL("./app/mobile/components/NoChat.vue", import.meta.url));
        },
      }
    : {},

  build: {
    transpile: ["vuetify"],
  },

  nitro: {
    // Lets the Socket.IO server (server/plugins/socket.io.js) accept WebSocket connections.
    experimental: { websocket: true },
  },

  compatibilityDate: "2026-12-10",
});

export default isApp ? { ...defu(mobileConfig(process.argv.includes("dev")), config), routeRules: {} } : config;
