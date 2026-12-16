import { test } from "node:test";
import assert from "node:assert/strict";
import { surfWatch } from "../shared/utils/surfWatch.js";

const pipe = { key: "lexus-pipe-masters-2026", state: "live", source: "https://www.worldsurfleague.com/events/x/main" };
const primary = (event, locale) => surfWatch(event, locale).filter((o) => o.primary).map((o) => o.id);

test("a Portuguese visitor's watch button is ge tv, when it has the event", () => {
  assert.deepEqual(primary(pipe, "pt-BR"), ["getv"]);
  assert.equal(surfWatch(pipe, "pt-BR")[0].note, "getv");
});

test("without ge tv, no button that might not play in Brazil", () => {
  const other = { ...pipe, key: "fiji-pro-2027" };
  assert.deepEqual(primary(other, "pt-BR"), []);
  assert.equal(surfWatch(other, "pt-BR")[0].note, "getvSome");
});

test("English visitors get WSL's stream, not the one only Brazil can play", () => {
  assert.deepEqual(primary(pipe, "en"), ["wsl"]);
});

test("the official page only when known, and nothing once it's over", () => {
  assert.ok(!surfWatch({ ...pipe, source: null }, "en").some((o) => o.id === "site"));
  assert.deepEqual(surfWatch({ ...pipe, state: "over" }, "pt-BR"), []);
});
