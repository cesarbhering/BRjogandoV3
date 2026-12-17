// Draws the artwork of the fighting games (our own: slashes of colour and the game's name in the site's font, nothing of
// the publishers'):  node scripts/fighting-art.mjs   (needs cwebp). The files it writes are in git.
import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";

const FONTS = ["app/assets/style/assets/fonts/Poppins-Black.ttf"];
const GAMES = [
  { slug: "street-fighter-6", file: "streetFighter6Bg", lines: ["STREET", "FIGHTER 6"], colors: ["#1b0b3b", "#7a1fd1", "#ff5a1f", "#ffc400"] },
  { slug: "tekken-8", file: "tekken8Bg", lines: ["TEKKEN 8"], colors: ["#0b0d14", "#5b0a12", "#d7141f", "#3aa0ff"] },
];

const slash = (x, width, color, w, h, opacity = 1) => `<path d="M${x} 0h${width}l${-h * 0.45} ${h}h${-width}z" fill="${color}" opacity="${opacity}"/>`;
const background = ([deep, dark, hot, spark], w, h) =>
  `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset="1" stop-color="${deep}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/>` +
  slash(w * 0.36, w * 0.17, hot, w, h, 0.95) + slash(w * 0.55, w * 0.02, spark, w, h) + slash(w * 0.24, w * 0.05, hot, w, h, 0.45) + slash(w * 0.6, w * 0.3, deep, w, h, 0.5) + slash(w * 1.02, w * 0.012, spark, w, h, 0.7);

function save(path, width, svg) {
  const png = `${path}.png`;
  writeFileSync(png, new Resvg(svg, { fitTo: { mode: "width", value: width }, font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: "Poppins" } }).render().asPng());
  execFileSync("cwebp", ["-quiet", "-q", "88", png, "-o", `${path}.webp`]);
  rmSync(png);
}

for (const { slug, file, lines, colors } of GAMES) {
  // Behind a match and on the game's page: no name, those places write it.
  save(`public/images/home/games/${slug}`, 1200, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675">${background(colors, 1200, 675)}</svg>`);
  // Upcoming cards: the name in white in the middle of the right side, at most 54 tall (CLAUDE.md, live matches).
  const size = lines.length > 1 ? 25 : 34;
  const text = lines.map((line, i) => `<text x="290" y="${68 + size * 0.36 + (i - (lines.length - 1) / 2) * size * 1.05}" font-size="${size}" font-family="Poppins" font-weight="900" fill="#fff" text-anchor="middle">${line}</text>`).join("");
  save(`app/assets/image/${file}`, 784, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 392 136" width="392" height="136">${background(colors, 392, 136)}${text}</svg>`);
}
