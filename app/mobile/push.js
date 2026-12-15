// The app's side of notifications: the three switches, the phone's permission, and telling our server what
// to send to this phone (server/push/). Everything is off until the person turns something on: only then does
// Firebase give the phone an address, and turning everything off deletes it there and here.
//
// The first time the person saves a match or follows a team, the app asks once whether to tell them when their matches
// start (AskOnSave.vue; owner, 2026-12-15): "Yes" turns on "when it starts". Never on by itself: the privacy policy's
// legal basis is consent, which takes an action (LGPD).
//
// One instance for the whole app. App.vue starts it (startPush); screens use usePush.
import { Capacitor } from "@capacitor/core";
import { FirebaseMessaging } from "./messaging";

const STORAGE_KEY = "brj-push";
export const PUSH_EVENTS = ["soon", "live", "result"];
const MAX_ITEMS = 300; // the server's limit for each list
// The server forgets phones it hasn't heard from for months: an unchanged state is sent again now and then.
const RESEND_MS = 7 * 24 * 60 * 60 * 1000;
const SETTLE_MS = 1200; // several changes in a row are sent once

const prefs = reactive({ soon: false, live: false, result: false });
// "unsupported" (a browser), "prompt" (not asked yet), "granted" or "denied" (only the phone's settings change it).
const permission = ref("unsupported");
const failed = ref(false); // the last attempt didn't reach Firebase or our server; tried again by itself
let asked = false; // the question at the first save was already shown (yes or no)
const askNow = ref(false); // show it now
// What the server has: the address it knows, and the last state sent to it.
let sent = { address: null, state: null, at: 0 };

let messaging = null; // the plugin, or null where there are no notifications
let platform = null;
let state = null; // () => what to send, from the saved lists; null until they were read from the phone
let channelName = () => "";

const anyOn = () => PUSH_EVENTS.some((event) => prefs[event]);

function store() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ prefs: { ...prefs }, sent, asked }));
  } catch {
    // Storage blocked: until the app closes.
  }
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    for (const event of PUSH_EVENTS) prefs[event] = saved.prefs?.[event] === true;
    if (typeof saved.sent?.address === "string") sent = saved.sent;
    asked = saved.asked === true;
  } catch {
    // Nothing valid: all off.
  }
}

async function checkPermission() {
  if (!messaging) return;
  const { receive } = await messaging.checkPermissions();
  permission.value = receive === "granted" || receive === "denied" ? receive : "prompt";
}

// ---- Telling the server --------------------------------------------------------------------

async function sendOnce() {
  if (!messaging || !state) return;
  if (!anyOn() || permission.value !== "granted") {
    if (!sent.address) return;
    await $fetch("/api/push/device", { method: "DELETE", body: { address: sent.address } });
    sent = { address: null, state: null, at: 0 };
    store();
    if (!anyOn()) await messaging.deleteToken();
    return;
  }
  // Android needs the channel before the first notification; creating it again only renames it.
  if (platform === "android") await messaging.createChannel({ id: "matches", name: channelName(), importance: 4 });
  const { token: address } = await messaging.getToken();
  const body = { platform, ...prefs, ...state() };
  const json = JSON.stringify(body);
  if (sent.address === address && sent.state === json && Date.now() - sent.at < RESEND_MS) return;
  await $fetch("/api/push/device", { method: "PUT", body: { ...body, address, previousAddress: sent.address || undefined } });
  sent = { address, state: json, at: Date.now() };
  store();
}

let busy = null;
let again = false;
/** Brings the server up to date. Never throws; a failure is tried again when the app comes back or reconnects. */
function sync() {
  if (busy) {
    again = true;
    return busy;
  }
  busy = (async () => {
    do {
      again = false;
      try {
        await sendOnce();
        failed.value = false;
      } catch (error) {
        console.warn(`[push] ${error?.message || error}`);
        failed.value = true;
      }
    } while (again);
  })().finally(() => (busy = null));
  return busy;
}

let timer = null;
function syncSoon() {
  clearTimeout(timer);
  timer = setTimeout(sync, SETTLE_MS);
}

// ---- For the screens -------------------------------------------------------------------------

/** Turns events on or off. Resolves to false when the phone doesn't allow notifications. */
async function set(events, on) {
  if (!messaging) return false;
  if (on && permission.value !== "granted") {
    await messaging.requestPermissions();
    await checkPermission();
    if (permission.value !== "granted") return false;
  }
  for (const event of events) prefs[event] = on;
  store();
  sync(); // not awaited: the switch answers at once
  return true;
}

/** The question at the first save, answered: yes turns on "when it starts". Never shown again either way. */
async function answerAsk(yes) {
  askNow.value = false;
  asked = true;
  store();
  if (yes) await set(["live"], true);
}

export const usePush = () => ({
  prefs: readonly(prefs),
  supported: computed(() => permission.value !== "unsupported"),
  denied: computed(() => permission.value === "denied"),
  anyOn: computed(anyOn),
  failed: readonly(failed),
  set,
  askNow: readonly(askNow),
  answerAsk,
});

// ---- Starting ----------------------------------------------------------------------------------

// In a browser during development there is no plugin: a stand-in, so the screens and the server can be tried.
function fakeMessaging() {
  let receive = "prompt";
  return {
    checkPermissions: async () => ({ receive }),
    requestPermissions: async () => ({ receive: (receive = window.__denyPush ? "denied" : "granted") }),
    getToken: async () => ({ token: `development-browser-${(localStorage["brj-push-dev"] ||= crypto.randomUUID())}` }),
    deleteToken: async () => localStorage.removeItem("brj-push-dev"),
    createChannel: async () => {},
  };
}

/** Called once, in App.vue's setup. */
export function startPush({ onForeground }) {
  const { bookmarks, follows, exceptions, ready } = useSaved();
  const { locale, t } = useI18n();
  load();
  channelName = () => t("push.channel");

  onMounted(async () => {
    if (Capacitor.isNativePlatform()) {
      messaging = FirebaseMessaging;
      platform = Capacitor.getPlatform();
      messaging.addListener("tokenReceived", syncSoon); // Firebase changed the address
      // With the app open, the iPhone shows the notification itself (capacitor.config.json); Android doesn't.
      if (platform === "android") messaging.addListener("notificationReceived", ({ notification }) => onForeground(notification));
    } else if (import.meta.dev) {
      messaging = fakeMessaging();
      platform = "android";
      if (anyOn()) await messaging.requestPermissions();
    } else return;
    await checkPermission();

    // The first save (a match bookmarked, a team followed) after the lists were read: what was already saved when the
    // app opened doesn't count, so it isn't asked at start. Not when something is on already, or the phone blocks them.
    let counted = null;
    watch(
      [ready, () => bookmarks.value.length, () => follows.value.length],
      ([isReady, matches, teams]) => {
        if (!isReady) return;
        const more = counted && (matches > counted[0] || teams > counted[1]);
        counted = [matches, teams];
        if (more && !asked && !anyOn() && permission.value !== "denied") askNow.value = true;
      },
      { immediate: true }
    );

    // Only with the saved lists read from the phone: before that they're empty, and the server would believe it.
    watch(
      [ready, bookmarks, follows, exceptions, locale],
      () => {
        if (!ready.value) return;
        state = () => ({
          locale: locale.value,
          follows: follows.value.slice(-MAX_ITEMS).map(({ type, id }) => ({ type, id })),
          matches: bookmarks.value.slice(-MAX_ITEMS),
          exceptions: exceptions.value.slice(-MAX_ITEMS).map(({ id }) => id),
        });
        if (anyOn() || sent.address) syncSoon();
      },
      { immediate: true }
    );

    // Back in the app (perhaps from the phone's settings) or online again.
    const recheck = async () => {
      if (document.hidden) return;
      await checkPermission();
      if (anyOn() || sent.address) syncSoon();
    };
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("online", recheck);
  });
}
