// https://nuxt.com/docs/api/configuration/nuxt-config
import vuetify, { transformAssetUrls } from "vite-plugin-vuetify";

export default defineNuxtConfig({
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
    strategy: "prefix_except_default",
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

  build: {
    transpile: ["vuetify"],
  },

  nitro: {
    // Lets the Socket.IO server (server/plugins/socket.io.js) accept WebSocket connections.
    experimental: { websocket: true },
  },

  compatibilityDate: "2026-12-10",
});
