// Vuetify with only the components the templates use: vite-plugin-vuetify (nuxt.config.ts) imports each
// <v-…> component and its styles where it appears, so visitors don't download the whole library.
// The core styles (resets, helper classes like mr-2) come from the css list in nuxt.config.ts.
import { createVuetify } from "vuetify";

export default defineNuxtPlugin((nuxtApp) => {
  const vuetify = createVuetify({ ssr: true });
  nuxtApp.vueApp.use(vuetify);
});
