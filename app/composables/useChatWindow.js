// Chat rooms opened in their own browser window (pages/chat.vue), shared by the global chat
// (components/chat/ChatDock.vue), each match's chat (components/modals/MatchModal.vue) and the UFC and surf events'.
// Kept per room at module level, so a match chat stays detached when its modal closes and reopens.
const detached = reactive(new Map()); // room -> Window
let watcher = null;

// In the page's language: /chat in Portuguese, /en/chat in English.
const windowUrl = (room, localePath) =>
  localePath(room === "global" ? "/chat" : `/chat?room=${encodeURIComponent(room)}`);

// Notices when the visitor closes a chat window, so the chat comes back to the page.
function watchWindows() {
  if (watcher) return;
  watcher = setInterval(() => {
    for (const [room, win] of detached) if (win.closed) detached.delete(room);
    if (!detached.size) {
      clearInterval(watcher);
      watcher = null;
    }
  }, 1000);
}

export function useChatWindow() {
  const localePath = useLocalePath();
  const isDetached = (room) => detached.has(room);

  // Returns false when the browser blocked the pop-up.
  function detach(room) {
    const win = window.open(windowUrl(room, localePath), `brjogando-chat-${room.replace(/\W/g, "-")}`, "popup,width=440,height=720");
    if (!win) return false;
    detached.set(room, markRaw(win));
    watchWindows();
    return true;
  }

  function bringBack(room) {
    const win = detached.get(room);
    if (win && !win.closed) win.close();
    detached.delete(room);
  }

  return { isDetached, detach, bringBack };
}
