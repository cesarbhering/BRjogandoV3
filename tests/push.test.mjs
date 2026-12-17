// The phone app's notifications (server/push/), with a database in a temporary folder and a fake Firebase.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createVerify } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openChatDb } from "../server/chat/db.js";
import { claimEvent, cleanUp, deleteDevice, deviceById, listDevices, recipients, saveDevice } from "../server/push/store.js";
import { parseDevice } from "../server/push/validate.js";
import { buildMessage } from "../server/push/message.js";
import { createDispatcher, dueEvents } from "../server/push/dispatch.js";
import { createFcm, parseServiceAccount } from "../server/push/fcm.js";

const db = openChatDb(join(mkdtempSync(join(tmpdir(), "brj-push-")), "test.sqlite"));
const reset = () => db.exec("DELETE FROM push_devices; DELETE FROM push_events;");
const NOW = Date.parse("2026-12-12T12:00:00Z");
const MIN = 60_000;
const at = (minutes) => new Date(NOW + minutes * MIN).toISOString();
const address = (n) => `device-address-number-${n}`;
const device = (n, over = {}) => ({ address: address(n), platform: "android", locale: "pt-BR", soon: true, live: true, result: true, follows: [], matches: [], exceptions: [], ...over });
const match = (over = {}) => ({
  id: 1, status: "not_started", begin_at: at(10), league: { name: "PGL Major" }, videogame: { name: "Counter-Strike" },
  opponents: [{ type: "Team", opponent: { id: 10, name: "FURIA", acronym: "FUR" } }, { type: "Team", opponent: { id: 20, name: "Team Spirit", acronym: "TS" } }],
  results: [{ team_id: 20, score: 1 }, { team_id: 10, score: 2 }], ...over,
});
const to = (m, event) => recipients(db, m, event).map((d) => Number(d.address.split("-").pop())).sort();
const quiet = { info() {}, error(...args) { throw new Error(args.join(" ")); } };

test("who is told: saved, followed, left out, switches", () => {
  reset();
  saveDevice(db, device(1, { matches: [1] }));
  saveDevice(db, device(2, { follows: [{ type: "team", id: 10 }] }));
  saveDevice(db, device(3, { follows: [{ type: "team", id: 10 }], exceptions: [1] }));
  saveDevice(db, device(4, { follows: [{ type: "team", id: 10 }], exceptions: [1], matches: [1] }));
  saveDevice(db, device(5, { follows: [{ type: "player", id: 10 }] })); // a player with a team's number
  saveDevice(db, device(6, { follows: [{ type: "team", id: 99 }], matches: [2] }));
  saveDevice(db, device(7, { matches: [1], live: false }));
  saveDevice(db, device(8, { follows: [{ type: "team", id: 10 }, { type: "team", id: 20 }] })); // once, not twice
  assert.deepEqual(to(match(), "soon"), [1, 2, 4, 7, 8]);
  assert.deepEqual(to(match(), "live"), [1, 2, 4, 8]);
  const duel = match({ opponents: [{ type: "Player", opponent: { id: 10, name: "Maru" } }, { type: "Player", opponent: { id: 11, name: "Dark" } }], id: 3 });
  assert.deepEqual(to(duel, "soon"), [5]);
});

test("a device's state is replaced, moves to its new address, and is deleted whole", () => {
  reset();
  saveDevice(db, device(1, { matches: [1, 2] }));
  saveDevice(db, device(1, { matches: [2] }));
  assert.deepEqual(to(match(), "soon"), []);
  saveDevice(db, device(2, { matches: [1], previousAddress: address(1) }));
  assert.deepEqual(to(match(), "soon"), [2]);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM push_devices").get().n, 1);
  assert.equal(deleteDevice(db, address(2)), true);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM push_targets").get().n, 0);
});

test("each event once; 'soon' again only when the match moved well later", () => {
  reset();
  assert.equal(claimEvent(db, 1, "soon", NOW), true);
  assert.equal(claimEvent(db, 1, "soon", NOW), false);
  assert.equal(claimEvent(db, 1, "soon", NOW + 10 * MIN), false);
  assert.equal(claimEvent(db, 1, "soon", NOW + 60 * MIN), true);
  assert.equal(claimEvent(db, 1, "live", NOW), true);
  assert.equal(claimEvent(db, 1, "live", NOW + 60 * MIN), false);
});

test("what is due, and what is too old to tell", () => {
  const names = (lists) => dueEvents({ upcoming: [], running: [], ended: [], ...lists }, NOW).map((d) => `${d.event}${d.match.id}`);
  assert.deepEqual(names({ upcoming: [match({ id: 1, begin_at: at(11) }), match({ id: 2, begin_at: at(9) }), match({ id: 3, begin_at: at(-2) })] }), ["soon2"]);
  assert.deepEqual(names({ running: [match({ id: 1, begin_at: at(-1) }), match({ id: 2, begin_at: at(-40) })] }), ["live1"]);
  const over = { status: "finished" };
  assert.deepEqual(names({ ended: [match({ id: 1, ...over, end_at: at(-1) }), match({ id: 2, ...over, end_at: at(-90) }), match({ id: 3, status: "canceled", end_at: at(-1) }), match({ id: 4, ...over })] }), ["result1"]);
  assert.deepEqual(names({ upcoming: [match({ begin_at: at(5), opponents: [match().opponents[0]] })] }), []);
});

test("the texts", () => {
  const text = (m, event, locale) => { const x = buildMessage(m, event, locale, NOW); return `${x.title} | ${x.body}`; };
  assert.equal(text(match(), "soon", "pt-BR"), "FURIA x Team Spirit | Começa em 10 minutos · PGL Major · Counter-Strike");
  assert.equal(text(match(), "live", "en"), "FURIA vs Team Spirit | It's live! · PGL Major · Counter-Strike");
  assert.equal(text(match(), "result", "pt-BR"), "FURIA 2 x 1 Team Spirit | Resultado final · PGL Major · Counter-Strike");
  assert.equal(text(match({ forfeit: true, winner_id: 10 }), "result", "pt-BR"), "FURIA x Team Spirit | Vitória por W.O.: FURIA · PGL Major · Counter-Strike");
  assert.deepEqual(buildMessage(match(), "soon", "en", NOW).data, { match: "1", event: "soon" });
});

test("a whole match, with a restart, an uninstalled app and overlapping ticks", async () => {
  reset();
  saveDevice(db, device(1, { follows: [{ type: "team", id: 10 }] }));
  saveDevice(db, device(2, { matches: [1], locale: "en" }));
  saveDevice(db, device(3, { matches: [1] }));
  const sent = [];
  let lists = { upcoming: [match()], running: [], ended: [] };
  const create = () => createDispatcher({ db, log: quiet, clock: () => NOW, lists: () => lists,
    send: async (a, m) => { await new Promise((r) => setTimeout(r, 2)); if (a === address(3)) return "gone"; sent.push(`${a.at(-1)} ${m.data.event} ${m.title}`); return "sent"; } });
  let tick = create();
  await Promise.all([tick(), tick()]);
  await tick();
  assert.deepEqual(sent.sort(), ["1 soon FURIA x Team Spirit", "2 soon FURIA vs Team Spirit"]);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM push_devices").get().n, 2);
  sent.length = 0;
  tick = create(); // restarted: the database remembers
  await tick();
  assert.deepEqual(sent, []);
  lists = { upcoming: [], running: [match({ status: "running", begin_at: at(0) })], ended: [] };
  await tick();
  lists = { upcoming: [], running: [], ended: [match({ status: "finished", end_at: at(0) })] };
  await tick(); await tick();
  assert.deepEqual(sent.sort(), ["1 live FURIA x Team Spirit", "1 result FURIA 2 x 1 Team Spirit", "2 live FURIA vs Team Spirit", "2 result FURIA 2–1 Team Spirit"]);
});

test("devices not seen for months are forgotten", () => {
  reset();
  saveDevice(db, device(1), NOW - 200 * 24 * 60 * MIN);
  saveDevice(db, device(2), NOW - 30 * 24 * 60 * MIN);
  assert.equal(cleanUp(db, NOW), 1);
});

test("what the app sends is checked", () => {
  assert.ok(parseDevice(device(1, { follows: [{ type: "team", id: 1 }] })));
  for (const bad of [null, {}, device(1, { address: "short" }), device(1, { address: "x".repeat(30) + "' OR 1" }), device(1, { platform: "web" }), device(1, { matches: ["1"] }), device(1, { matches: [-1] }), device(1, { follows: [{ type: "match", id: 1 }] }), device(1, { follows: undefined }), device(1, { matches: Array(301).fill(1) })]) assert.equal(parseDevice(bad), null);
  assert.equal(parseDevice(device(1, { soon: "yes", locale: "xx" })).soon, false);
});

test("Firebase: signing, the request, retries and errors", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const file = { project_id: "brj", client_email: "a@b.c", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) };
  for (const value of [file, JSON.stringify(file), Buffer.from(JSON.stringify(file)).toString("base64"), { ...file, private_key: file.private_key.replaceAll("\n", "\\n") }]) assert.equal(parseServiceAccount(value).private_key, file.private_key);
  assert.equal(parseServiceAccount(""), null);
  assert.throws(() => parseServiceAccount("{}"));

  const calls = [];
  let answers = [];
  const reply = (status, body = {}, headers = {}) => new Response(JSON.stringify(body), { status, headers });
  const fetch = async (url, options) => {
    calls.push({ url, ...options });
    if (url.includes("oauth2")) return reply(200, { access_token: "T", expires_in: 3600 });
    return answers.shift();
  };
  const waits = [];
  const send = createFcm(parseServiceAccount(file), { fetch, wait: async (ms) => waits.push(ms) });
  const message = buildMessage(match(), "soon", "pt-BR", NOW);

  answers = [reply(200), reply(200)];
  assert.deepEqual(await Promise.all([send(address(1), message), send(address(2), message)]), ["sent", "sent"]);
  assert.equal(calls.filter((c) => c.url.includes("oauth2")).length, 1);
  const jwt = new URLSearchParams(calls[0].body).get("assertion").split(".");
  assert.ok(createVerify("RSA-SHA256").update(`${jwt[0]}.${jwt[1]}`).verify(publicKey, jwt[2], "base64url"));
  const call = calls.find((c) => c.url.includes("fcm"));
  assert.equal(call.url, "https://fcm.googleapis.com/v1/projects/brj/messages:send");
  assert.equal(call.headers.authorization, "Bearer T");
  assert.equal(JSON.parse(call.body).message.android.ttl, "600s");

  const fcmError = (status, errorCode) => reply(status, { error: { status: "X", details: [{ errorCode }] } });
  answers = [fcmError(404, "UNREGISTERED")];
  assert.equal(await send(address(1), message), "gone");
  answers = [reply(400, { error: { status: "INVALID_ARGUMENT", details: [{ fieldViolations: [{ field: "message.token" }] }] } })];
  assert.equal(await send(address(1), message), "gone");
  answers = [fcmError(400, "INVALID_ARGUMENT")];
  assert.equal(await send(address(1), message), "INVALID_ARGUMENT");
  answers = [fcmError(401, "THIRD_PARTY_AUTH_ERROR")];
  assert.equal(await send(address(1), message), "THIRD_PARTY_AUTH_ERROR");
  answers = [reply(429, {}, { "retry-after": "3" }), fcmError(503, "UNAVAILABLE"), reply(200)];
  assert.equal(await send(address(1), message), "sent");
  assert.deepEqual(waits, [3000, 2000]);
  answers = [fcmError(500, "INTERNAL"), fcmError(500, "INTERNAL"), fcmError(500, "INTERNAL")];
  assert.equal(await send(address(1), message), "INTERNAL");
});

test("the admin's list: last heard from first, what each saved, never the whole address", () => {
  const now = Date.parse("2026-12-15T15:00:00Z");
  saveDevice(db, device(901, { matches: [1, 2], follows: [{ type: "team", id: 7 }] }), now - 60 * 60 * 1000);
  saveDevice(db, device(902, { locale: "en", soon: false }), now - 5 * 60 * 1000);
  const listed = listDevices(db).filter((d) => [now - 60 * 60 * 1000, now - 5 * 60 * 1000].includes(d.seenAt));
  assert.deepEqual(listed.map((d) => [d.locale, d.soon, d.matches, d.follows, d.start.length]), [["en", false, 0, 0, 8], ["pt-BR", true, 2, 1, 8]]);
  assert.ok(listed.every((d) => !("address" in d)));
  assert.equal(deviceById(db, listed[0].id).address, address(902));
  assert.equal(deviceById(db, 999999), null);
  deleteDevice(db, address(901));
  deleteDevice(db, address(902));
});
