// One Socket.IO connection for the whole page, shared by every chat room on screen.
// The visitor only picks a nickname. The server returns a token that is kept in
// localStorage, so the same nickname comes back on the next visit.
import { io } from "socket.io-client";

export const TOKEN_KEY = "brj-chat-token";

let socket = null;

// How many chat components on the page show each room. The socket leaves a room on the server only
// when the last one goes: two components can show the same room (the match modal's chat and its
// phone layer, for one), and the closing one unmounts after the other has mounted. Leaving then
// would take the socket out of the room the visible chat still sends to ("not_in_room").
const roomUsers = new Map();

function holdRoom(name) {
  roomUsers.set(name, (roomUsers.get(name) || 0) + 1);
}

// True when nothing else on the page shows the room any more.
function releaseRoom(name) {
  const left = (roomUsers.get(name) || 1) - 1;
  if (left > 0) roomUsers.set(name, left);
  else roomUsers.delete(name);
  return left <= 0;
}

export function readToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeToken(token) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Private mode: the session lasts until the tab closes.
  }
}

const request = (eventName, payload) =>
  new Promise((resolve) => {
    socket.timeout(10_000).emit(eventName, payload, (error, reply) => {
      resolve(error ? { ok: false, error: "timeout" } : reply);
    });
  });

export function useChat() {
  const user = useState("chat-user", () => null);
  const connected = useState("chat-connected", () => false);

  function connect() {
    if (socket || import.meta.server) return socket;
    socket = io({ auth: (send) => send({ token: readToken() }) });
    socket.on("connect", () => (connected.value = true));
    socket.on("disconnect", () => (connected.value = false));
    socket.on("session", ({ user: current }) => (user.value = current));
    return socket;
  }

  async function createSession(nickname) {
    connect();
    const reply = await request("session:create", { nickname });
    if (reply.ok) {
      writeToken(reply.token);
      user.value = reply.user;
    }
    return reply;
  }

  return { user, connected, connect, createSession, request };
}

// Keeps one room's messages in sync while the calling component is mounted.
// room is a ref or getter, so the room can change (e.g. the modal switches match).
export function useChatRoom(room) {
  const { connect, request } = useChat();
  const messages = ref([]);
  const hasMore = ref(false);
  const loading = ref(true);
  let current = null;

  function onMessage(message) {
    if (message.room === current && !messages.value.some((m) => m.id === message.id)) {
      messages.value.push(message);
    }
  }

  async function join(name) {
    current = name;
    loading.value = true;
    const reply = await request("room:join", { room: name });
    if (current !== name) return;
    messages.value = reply.ok ? reply.messages : [];
    hasMore.value = !!reply.hasMore;
    loading.value = false;
  }

  // Rejoin after a reconnect, so messages sent while offline show up.
  const onReconnect = () => current && join(current);

  async function loadOlder() {
    if (!hasMore.value || !messages.value.length) return;
    const name = current;
    const reply = await request("room:history", { room: name, beforeId: messages.value[0].id });
    if (!reply.ok || current !== name) return;
    messages.value = [...reply.messages, ...messages.value];
    hasMore.value = reply.hasMore;
  }

  async function send(body, extra = {}) {
    return request("message:send", { room: current, body, ...extra });
  }

  onMounted(() => {
    const s = connect();
    s.on("message:new", onMessage);
    s.io.on("reconnect", onReconnect);
    watch(
      () => toValue(room),
      (name, previous) => {
        if (previous && releaseRoom(previous)) request("room:leave", { room: previous });
        if (name) {
          holdRoom(name);
          join(name);
        }
      },
      { immediate: true }
    );
  });

  onBeforeUnmount(() => {
    if (!socket) return;
    socket.off("message:new", onMessage);
    socket.io.off("reconnect", onReconnect);
    if (current && releaseRoom(current)) request("room:leave", { room: current });
    current = null;
  });

  return { messages, hasMore, loading, loadOlder, send };
}
