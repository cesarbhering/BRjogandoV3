// Sends through Firebase Cloud Messaging's HTTP v1 API, which delivers to Android and, through Apple, to
// iPhones. No SDK: one signed request for an access token (an hour), then one request per device.
import { createSign } from "node:crypto";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const TIMEOUT_MS = 10_000;
const RETRIES = 2; // for "busy, try later" answers
const MAX_WAIT_MS = 20_000;

const base64url = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** The service account from NUXT_FIREBASE_SERVICE_ACCOUNT: the file's JSON, or that in base64. Null when unset. */
export function parseServiceAccount(value) {
  if (!value) return null;
  let account = value;
  if (typeof value === "string") {
    const text = value.trim();
    account = JSON.parse(text.startsWith("{") ? text : Buffer.from(text, "base64").toString("utf8"));
  }
  if (!account.client_email || !account.private_key || !account.project_id) throw new Error("not a service account file");
  // Some panels store the key's line breaks as the two characters "\n".
  return { ...account, private_key: account.private_key.replaceAll("\\n", "\n") };
}

export function createFcm(account, { fetch = globalThis.fetch, wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let access = null; // { promise, until }

  function accessToken() {
    if (access && Date.now() < access.until) return access.promise;
    const iat = Math.floor(Date.now() / 1000);
    const unsigned = `${base64url({ alg: "RS256", typ: "JWT" })}.${base64url({ iss: account.client_email, scope: SCOPE, aud: TOKEN_URL, iat, exp: iat + 3600 })}`;
    const assertion = `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(account.private_key, "base64url")}`;
    const request = {
      until: Date.now() + 50 * 60 * 1000,
      promise: fetch(TOKEN_URL, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }).toString(),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }).then(async (response) => {
        if (!response.ok) throw new Error(`Google refused the service account (HTTP ${response.status})`);
        return (await response.json()).access_token;
      }),
    };
    access = request;
    request.promise.catch(() => access === request && (access = null)); // asked again next time
    return request.promise;
  }

  /** Resolves to "sent", "gone" (the app was uninstalled: forget the device) or an error's name. */
  return async function send(address, message) {
    const expires = Math.floor(Date.now() / 1000) + message.ttl;
    const body = JSON.stringify({
      message: {
        // Firebase is replacing registration tokens with installation ids ("fid"); "token" takes both for now.
        token: address,
        notification: { title: message.title, body: message.body },
        data: message.data,
        android: { priority: "high", ttl: `${message.ttl}s`, collapse_key: message.tag, notification: { channel_id: "matches", tag: message.tag } },
        apns: {
          headers: { "apns-priority": "10", "apns-expiration": String(expires), "apns-collapse-id": message.tag },
          payload: { aps: { sound: "default", "thread-id": message.tag } },
        },
      },
    });
    for (let attempt = 0; ; attempt++) {
      let response;
      try {
        response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
          method: "POST",
          headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json; UTF-8" },
          body,
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (error) {
        // Not retried after a timeout: it may have been delivered, and twice is worse than never.
        return error.name === "TimeoutError" ? "TIMEOUT" : `NETWORK: ${error.message}`;
      }
      if (response.ok) return "sent";
      const { error = {} } = await response.json().catch(() => ({}));
      const details = Array.isArray(error.details) ? error.details : [];
      const code = details.find((d) => d.errorCode)?.errorCode || error.status || `HTTP ${response.status}`;
      if (code === "UNREGISTERED") return "gone";
      // INVALID_ARGUMENT can also be our message's fault; only an address it names as wrong is forgotten.
      if (response.status === 400 && details.some((d) => d.fieldViolations?.some((v) => v.field === "message.token"))) return "gone";
      if ((response.status !== 429 && response.status < 500) || attempt >= RETRIES) return code;
      await wait(Math.min((Number(response.headers.get("retry-after")) || 2 ** attempt) * 1000, MAX_WAIT_MS));
    }
  };
}
