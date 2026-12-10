// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  devtools: { enabled: true },
  ssr: false,

  runtimeConfig: {
    public: {
      gtagId: 'G-54X94ZFNWQ',
    }
  },

  modules: ["@nuxtjs/i18n", "@pinia/nuxt"],

  i18n: {
    vueI18n: "./i18n.config.js", // resolved from the i18n/ folder
    strategy: "no_prefix",
    defaultLocale: "en",
    locales: [
      { code: "en", language: "en-US", name: "English" },
      { code: "pt-BR", language: "pt-BR", name: "Português" },
    ],
    // English is always the default; the visitor's choice is saved by plugins/locale.client.js
    detectBrowserLanguage: false,
  },

  css: [
    "vuetify/lib/styles/main.sass",
    "@mdi/font/css/materialdesignicons.min.css",
    "@fortawesome/fontawesome-free/css/all.css",
    "@/assets/style/main.scss",
  ],

  build: {
    transpile: ["vuetify"],
  },

  compatibilityDate: "2026-12-10",
});
