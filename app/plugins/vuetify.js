// Vuetify with only the components the templates use: vite-plugin-vuetify (nuxt.config.ts) imports each
// <v-…> component and its styles where it appears, so visitors don't download the whole library.
// The core styles (resets, helper classes like mr-2) come from the css list in nuxt.config.ts.
// Icons are inline SVG, no font: "mdi-…" names from utils/mdiIcons.js, Vuetify's own ($prev, $menu…) from its SVG set.
import { h } from "vue";
import { createVuetify } from "vuetify";
import { aliases, mdi } from "vuetify/iconsets/mdi-svg";
import { MDI_ICONS } from "~/utils/mdiIcons";

const icons = {
  defaultSet: "mdi",
  aliases,
  sets: { mdi: { component: (props) => h(mdi.component, { ...props, icon: MDI_ICONS[props.icon] }) } },
};

export default defineNuxtPlugin((nuxtApp) => {
  // The server can't measure the screen, so it guesses from the User-Agent: a phone, or a laptop-sized
  // window. Layouts that depend on width (header, phone agenda vs cards) then render the right way
  // for most visitors on the server, and the browser hydrates with the same guess before switching to
  // its real width. Googlebot's smartphone crawler gets the phone layout, like phones.
  const userAgent = import.meta.server ? useRequestHeaders(["user-agent"])["user-agent"] || "" : "";
  const size = useState("vuetify-ssr-size", () =>
    /Mobi|Android|iPhone|iPod/i.test(userAgent) ? { clientWidth: 390, clientHeight: 844 } : { clientWidth: 1366, clientHeight: 768 }
  );
  const vuetify = createVuetify({ icons, ssr: { ...size.value } });
  nuxtApp.vueApp.use(vuetify);
});
