import { Icon, addIcon } from "@iconify/vue";
// Logos that no public icon set has, kept as SVG files in app/assets/icons/.
import rocketLeagueSvg from "~/assets/icons/rocket-league.svg?raw";

// Registers an SVG file as an Iconify icon drawn in the current text colour (fill="currentColor"),
// so it follows the theme like the other game icons. viewBox is the part of the file to show.
function addSvgIcon(name, svg, viewBox) {
  const paths = [...svg.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map(([, d]) => `<path fill="currentColor" d="${d}"/>`);
  const [left, top, width, height] = viewBox;
  addIcon(name, { body: paths.join(""), left, top, width, height });
}

// The file's artboard is 779×565 with wide margins; the wordmark sits in about x 62–717, y 164–432.
addSvgIcon("brj:rocket-league", rocketLeagueSvg, [58, 160, 663, 276]);

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.component("Icon", Icon);
});
