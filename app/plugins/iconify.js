// The game icons (utils/gameIcon.js), all inside the site. "offline" is Iconify's component without its
// API: an icon that isn't registered here shows nothing, instead of being fetched from Iconify's servers
// (a third party the privacy policy would have to mention).
import { Icon, addIcon } from "@iconify/vue/offline";
import { siActivision, siCounterstrike, siDota2, siEa, siEpicgames, siLeagueoflegends, siUbisoft, siValorant } from "simple-icons";
// Logos that no public icon set has, kept as SVG files in app/assets/icons/.
import rocketLeagueSvg from "~/assets/icons/rocket-league.svg?raw";

const add = (name, path) => addIcon(name, { body: `<path fill="currentColor" d="${path}"/>`, width: 24, height: 24 });

for (const icon of [siActivision, siCounterstrike, siDota2, siEa, siEpicgames, siLeagueoflegends, siUbisoft, siValorant])
  add(`simple-icons:${icon.slug}`, icon.path);

// From Material Design Icons (Apache 2.0).
add("mdi:gamepad-variant", "M7 6h10a6 6 0 0 1 6 6a6 6 0 0 1-6 6c-1.78 0-3.37-.77-4.47-2h-1.06c-1.1 1.23-2.69 2-4.47 2a6 6 0 0 1-6-6a6 6 0 0 1 6-6M6 9v2H4v2h2v2h2v-2h2v-2H8V9zm9.5 3a1.5 1.5 0 0 0-1.5 1.5a1.5 1.5 0 0 0 1.5 1.5a1.5 1.5 0 0 0 1.5-1.5a1.5 1.5 0 0 0-1.5-1.5m3-3a1.5 1.5 0 0 0-1.5 1.5a1.5 1.5 0 0 0 1.5 1.5a1.5 1.5 0 0 0 1.5-1.5A1.5 1.5 0 0 0 18.5 9");
add("mdi:boxing-glove", "M19 16V6h3v10zM12 4H7S2 4 2 8v6c0 1.77 1 2.76 2.07 3.31A3.996 3.996 0 0 1 8 14h3v2H8a2 2 0 0 0-2 2a2 2 0 0 0 2 2h5c4 0 4-4 4-4V6s-1-2-5-2");
add("mdi:fire", "M17.66 11.2c-.23-.3-.51-.56-.77-.82c-.67-.6-1.43-1.03-2.07-1.66C13.33 7.26 13 4.85 13.95 3c-.95.23-1.78.75-2.49 1.32c-2.59 2.08-3.61 5.75-2.39 8.9c.04.1.08.2.08.33c0 .22-.15.42-.35.5c-.23.1-.47.04-.66-.12a.6.6 0 0 1-.14-.17c-1.13-1.43-1.31-3.48-.55-5.12C5.78 10 4.87 12.3 5 14.47c.06.5.12 1 .29 1.5c.14.6.41 1.2.71 1.73c1.08 1.73 2.95 2.97 4.96 3.22c2.14.27 4.43-.12 6.07-1.6c1.83-1.66 2.47-4.32 1.53-6.6l-.13-.26c-.21-.46-.77-1.26-.77-1.26m-3.16 6.3c-.28.24-.74.5-1.1.6c-1.12.4-2.24-.16-2.9-.82c1.19-.28 1.9-1.16 2.11-2.05c.17-.8-.15-1.46-.28-2.23c-.12-.74-.1-1.37.17-2.06c.19.38.39.76.63 1.06c.77 1 1.98 1.44 2.24 2.8c.04.14.06.28.06.43c.03.82-.33 1.72-.93 2.27");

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
