// Draws the phone app's icons, opening screens and store images from public/logo.svg:
//   node scripts/app-icons.mjs
// Run it again when the logo changes; the files it writes are in git.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { deflateSync, crc32 } from "node:zlib";
import { Resvg } from "@resvg/resvg-js";

const [BR, ARROW] = [...readFileSync("public/logo.svg", "utf8").matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
const WIDTH = 137.4; // of the mark: the arrow and "BR"
const HEIGHT = 63.6;
const NAVY = "#040c2d";

// The mark in the middle of a w×h picture, `size` wide.
const mark = (w, h, size, { br = "#fff", arrow = "#ffdf00" } = {}) =>
  `<g transform="translate(${(w - size) / 2} ${(h - (size * HEIGHT) / WIDTH) / 2}) scale(${size / WIDTH})"><path fill="${br}" d="${BR}"/><path fill="${arrow}" d="${ARROW}"/></g>`;
const glow = (w, h) =>
  `<defs><radialGradient id="g" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#002776"/><stop offset="1" stop-color="${NAVY}"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/>`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;

// opaque: without an alpha channel, which Apple refuses in icons.
function save(path, source, width, { opaque = false } = {}) {
  const image = new Resvg(source, { fitTo: { mode: "width", value: width } }).render();
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, opaque ? rgbPng(image) : image.asPng());
}

function rgbPng({ width, height, pixels }) {
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0, to = 0; y < height; y++) {
    to++; // filter: none
    for (let x = 0; x < width; x++, to += 3) pixels.copy(rows, to, (y * width + x) * 4, (y * width + x) * 4 + 3);
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([8, 2], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", deflateSync(rows, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

const square = svg(512, 512, glow(512, 512) + mark(512, 512, 380));
const RES = "android/app/src/main/res";
for (const [density, scale] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  const dir = `${RES}/mipmap-${density}`;
  // Adaptive icons: 108 units, of which only the middle 66 are always visible.
  save(`${dir}/ic_launcher_foreground.png`, svg(108, 108, mark(108, 108, 60)), 108 * scale);
  save(`${dir}/ic_launcher_monochrome.png`, svg(108, 108, mark(108, 108, 60, { arrow: "#fff" })), 108 * scale);
  save(`${dir}/ic_launcher.png`, svg(512, 512, `<clipPath id="c"><rect x="20" y="20" width="472" height="472" rx="96"/></clipPath><g clip-path="url(#c)">${glow(512, 512)}${mark(512, 512, 350)}</g>`), 48 * scale);
  save(`${dir}/ic_launcher_round.png`, svg(512, 512, `<clipPath id="c"><circle cx="256" cy="256" r="240"/></clipPath><g clip-path="url(#c)">${glow(512, 512)}${mark(512, 512, 330)}</g>`), 48 * scale);
}
// Android's opening screen shows the middle two thirds of this, in a circle, over the theme's colour.
save(`${RES}/drawable-nodpi/splash_icon.png`, svg(288, 288, mark(288, 288, 165)), 1152);

const IOS = "ios/App/App/Assets.xcassets";
save(`${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`, square, 1024, { opaque: true });
// Filled to the screen's height, so only the middle is seen on a phone.
for (const name of ["splash-2732x2732", "splash-2732x2732-1", "splash-2732x2732-2"])
  save(`${IOS}/Splash.imageset/${name}.png`, svg(2732, 2732, `<rect width="2732" height="2732" fill="${NAVY}"/>${mark(2732, 2732, 560)}`), 2732, { opaque: true });

save("store/icon-512.png", square, 512, { opaque: true });
save("store/feature-1024x500.png", svg(1024, 500, glow(1024, 500) + mark(1024, 500, 520)), 1024, { opaque: true });
