// Icons are bundled one by one (app/utils/mdiIcons.js, faIcons.js): a name missing from them draws nothing, silently.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { MDI_ICONS } from "../app/utils/mdiIcons.js";

const app = new URL("../app/", import.meta.url);
const files = readdirSync(app, { recursive: true })
  .filter((path) => /\.(vue|js|ts)$/.test(path) && !/(mdi|fa)Icons\.js$/.test(path))
  .map((path) => [path, readFileSync(new URL(path, app), "utf8")]);

test("every mdi- icon used in the app has its path", () => {
  for (const [path, text] of files)
    for (const [name] of text.matchAll(/\bmdi-[a-z0-9-]+/g)) {
      if (name === "mdi-svg") continue; // Vuetify's icon set, not an icon
      assert.ok(MDI_ICONS[name], `${path}: ${name} isn't in app/utils/mdiIcons.js`);
    }
});

test("every Font Awesome icon used is bundled, and no font class is left", () => {
  const known = new Set([...readFileSync(new URL("utils/faIcons.js", app), "utf8").matchAll(/"([a-z-]+)": read\(/g)].map((m) => m[1]));
  for (const [path, text] of files) {
    assert.doesNotMatch(text, /\bfa-(solid|regular|brands)\b|\bfa[srb] fa-/, path);
    for (const [tag] of text.matchAll(/<FaIcon [^>]*>/g))
      // name="x", or the quoted names inside :name="open ? 'x' : 'y'".
      for (const [, bound, value] of tag.matchAll(/ (:?)name="([^"]+)"/g))
        for (const name of bound ? [...value.matchAll(/'([^']+)'/g)].map((m) => m[1]) : [value])
          assert.ok(known.has(name), `${path}: ${name} isn't in app/utils/faIcons.js`);
  }
  const platforms = readFileSync(new URL("utils/streamInfo.js", app), "utf8");
  for (const [, name] of platforms.matchAll(/\/, "[^"]+", "([^"]+)"\]/g)) assert.ok(known.has(name), `streamInfo.js: ${name}`);
});
