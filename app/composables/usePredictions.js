// Predictions ("palpites"): who the visitor thinks will win each match. Kept on our server under a random key
// that this browser makes on the first pick and keeps in localStorage; there is no account. The state is
// shared, so a pick made in the match modal shows on the page under it.
const KEY = "brj-predictions-key";
export const SEEN_KEY = "brj-predictions-seen"; // results already told (plugins/predictions.client.js)

let memoryKey = null; // storage blocked: the key lasts until the tab closes

function readKey() {
  if (import.meta.server) return null;
  try {
    return localStorage.getItem(KEY) || memoryKey;
  } catch {
    return memoryKey;
  }
}

function makeKey() {
  // Not crypto.randomUUID: it needs HTTPS, and phones on the local network test over HTTP.
  memoryKey = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");
  try {
    localStorage.setItem(KEY, memoryKey);
  } catch {
    // Private mode.
  }
  return memoryKey;
}

const headers = (key = readKey()) => (key ? { "x-prediction-key": key } : {});

export function usePredictions() {
  const states = useState("predictions", () => ({})); // match id -> { open, total, counts, mine }
  const put = (id, state) => (states.value = { ...states.value, [id]: state });

  async function load(id) {
    const state = await $fetch(`/api/predictions/${id}`, { headers: headers() }).catch(() => null);
    if (state) put(id, state);
  }

  /** Resolves to null, or to an error code (i18n predictions.errors.<code>). */
  async function pick(id, side) {
    try {
      put(id, await $fetch(`/api/predictions/${id}`, { method: "PUT", body: { side }, headers: headers(readKey() || makeKey()) }));
      return null;
    } catch (error) {
      const code = error?.data?.data?.code || "failed";
      if (code === "closed") load(id);
      return code;
    }
  }

  /** The predictions page's data (/api/predictions); on the server, without the visitor's picks. */
  async function loadAll() {
    const all = await $fetch("/api/predictions", { headers: headers() });
    states.value = { ...states.value, ...Object.fromEntries([...all.open, ...all.mine].map((item) => [item.match.id, item.picks])) };
    return all;
  }

  async function deleteAll() {
    if (readKey()) {
      // Imported here, not above: it brings the chat's socket library, which most pages don't need.
      const { readToken } = await import("./useChat");
      const token = readToken();
      await $fetch("/api/predictions", { method: "DELETE", headers: { ...headers(), ...(token ? { "x-chat-token": token } : {}) } });
    }
    memoryKey = null;
    try {
      localStorage.removeItem(KEY);
      localStorage.removeItem(SEEN_KEY);
    } catch {
      // Nothing was stored.
    }
    states.value = {};
  }

  return { states, load, pick, loadAll, deleteAll, readKey, hasKey: () => !!readKey() };
}
