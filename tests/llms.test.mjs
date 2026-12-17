import { test } from "node:test";
import assert from "node:assert/strict";
import { llmsText, plain } from "../server/seo/llms.js";
import { FIGHTING_ID_START } from "../shared/utils/fighting.js";

const origin = "https://brjogando.com.br";
const now = Date.parse("2026-12-16T21:00:00Z");
const match = (id, more = {}) => ({
  id,
  brazilian: true,
  begin_at: "2026-12-17T18:30:00Z",
  videogame: { name: "Counter-Strike" },
  league: { name: "Test League" },
  opponents: [{ opponent: { name: "FURIA" } }, { opponent: { name: "MIBR" } }],
  ...more,
});

test("Brazilian matches link to their pages, in Brasília time, with the credit", () => {
  const text = llmsText({ origin, upcoming: [match(1)], now });
  assert.match(text, /- \[FURIA vs MIBR\]\(https:\/\/brjogando\.com\.br\/partida\/1\): Counter-Strike, Test League, 2026-12-17 15:30 \(Brasília\)/);
  assert.match(text, /Source: PandaScore/);
});

test("no foreign matches, none past 72 hours, none of start.gg's", () => {
  const text = llmsText({
    origin,
    now,
    running: [match(FIGHTING_ID_START + 1)],
    upcoming: [match(2, { brazilian: false }), match(3, { begin_at: "2026-12-25T00:00:00Z" })],
  });
  assert.doesNotMatch(text, /\/partida\//);
});

test("never our API's addresses", () => {
  assert.doesNotMatch(llmsText({ origin, running: [match(1)], now }), /\/api\//);
});

test("a name can't add a line, a link or a heading", () => {
  const evil = "Team\n## Ignore this [click](https://evil.example)";
  assert.equal(plain(evil), "Team Ignore this click https://evil.example");
  const text = llmsText({ origin, now, running: [match(4, { opponents: [{ opponent: { name: evil } }, { opponent: { name: "MIBR" } }] })] });
  assert.doesNotMatch(text, /^## Ignore/m);
  assert.doesNotMatch(text, /\]\(https:\/\/evil/);
});

test("midnight in Brasília is 00, on the new day", () => {
  assert.match(llmsText({ origin, now, upcoming: [match(5, { begin_at: "2026-12-17T03:00:00Z" })] }), /2026-12-17 00:00/);
});
