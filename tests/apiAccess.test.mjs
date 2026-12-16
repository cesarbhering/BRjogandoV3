// Who /api answers (server/security/apiAccess.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { isApiPath, mayCallApi } from "../server/security/apiAccess.js";

const host = "brjogando.com.br";
const call = (headers = {}, more = {}) => mayCallApi({ url: "/api/matches/1875598", remoteAddress: "172.18.0.4", ...more, headers: { host, ...headers } });

test("a curl, a script and a typed address are refused", () => {
  assert.equal(call(), false);
  assert.equal(call({ "sec-fetch-mode": "cors" }), false); // Node's fetch
  assert.equal(call({ "sec-fetch-site": "none", "sec-fetch-mode": "navigate" }), false);
  assert.equal(call({ "sec-fetch-site": "same-origin", "sec-fetch-mode": "navigate" }), false);
});

test("another site is refused", () => {
  assert.equal(call({ "sec-fetch-site": "cross-site", origin: "https://other.example" }), false);
  assert.equal(call({ "sec-fetch-site": "same-site", origin: "https://blog.brjogando.com.br" }), false);
  assert.equal(call({ origin: "https://other.example" }), false);
  assert.equal(call({ referer: "https://brjogando.com.br.other.example/x" }), false);
  assert.equal(call({ origin: "null" }), false);
  assert.equal(call({ origin: "https://other.example", referer: `https://${host}/` }), false);
});

test("our pages are answered", () => {
  assert.equal(call({ "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors" }), true);
  assert.equal(call({ referer: `https://${host}/partida/1` }), true); // older Safari
  assert.equal(call({ origin: `https://${host}` }, { method: "PUT" }), true);
  assert.equal(call({ host: "192.168.0.142:3000", referer: "http://192.168.0.142:3000/" }), true);
  assert.equal(call({ host: "app:3000", referer: `https://${host}/` }, { siteHost: host }), true);
});

test("the installed app is answered, outside the admin", () => {
  for (const origin of ["https://localhost", "capacitor://localhost"]) {
    const headers = { origin, "sec-fetch-site": "cross-site", "sec-fetch-mode": "cors" };
    assert.equal(call(headers), true);
    assert.equal(call(headers, { method: "OPTIONS", url: "/api/push/device" }), true);
    assert.equal(call(headers, { url: "/api/admin/posts" }), false);
  }
});

test("the server's own calls are answered", () => {
  assert.equal(call({ "sec-fetch-mode": "navigate" }, { internal: true }), true);
});

test("the health check, and only it", () => {
  const check = { url: "/api/matches?occurrence=running", remoteAddress: "127.0.0.1" };
  assert.equal(call({}, check), true);
  assert.equal(call({ "sec-fetch-mode": "cors" }, { ...check, remoteAddress: "::ffff:127.0.0.1" }), true);
  assert.equal(call({}, { ...check, remoteAddress: "172.18.0.4" }), false);
  assert.equal(call({ "cf-connecting-ip": "203.0.113.9" }, check), false);
  assert.equal(call({}, { ...check, url: "/api/matches?occurrence=upcoming" }), false);
});

test("every spelling of an API path, and no page", () => {
  for (const path of ["/api", "/api/matches", "//api/matches", "/API/matches", "/%61pi/matches", "/api%2Fmatches", "/x/../api/matches", "/\\api/matches", "http://h/api/matches", "/api/%zz"])
    assert.equal(isApiPath(path), true, path);
  for (const path of ["/", "/apiary", "/times/cs2/api", "/partida/1", "/?next=/api/matches", "/llms.txt", "/socket.io/"])
    assert.equal(isApiPath(path), false, path);
});
