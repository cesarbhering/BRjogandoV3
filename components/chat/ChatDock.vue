<template>
  <!-- The wrapper keeps the sidebar slot sized while the chat is expanded or detached. -->
  <div class="chat-dock" :class="{ mobile }">
    <div v-if="mode === 'expanded'" class="chat-dock-backdrop" @click="mode = 'docked'" />

    <section
      class="chat-dock-panel"
      :class="`is-${mode}`"
      :aria-label="$t('chat.globalTitle')"
      @keydown.esc="mode === 'expanded' && (mode = 'docked')"
    >
      <header class="chat-dock-header">
        <div class="chat-dock-title">
          <h2>{{ $t("chat.globalTitle") }}</h2>
          <p>{{ $t("chat.globalHint") }}</p>
        </div>
        <div v-if="mode !== 'detached'" class="chat-dock-actions">
          <button
            type="button"
            :title="mode === 'expanded' ? $t('chat.collapse') : $t('chat.expand')"
            :aria-label="mode === 'expanded' ? $t('chat.collapse') : $t('chat.expand')"
            @click="mode = mode === 'expanded' ? 'docked' : 'expanded'"
          >
            <v-icon size="18">{{ mode === "expanded" ? "mdi-arrow-collapse" : "mdi-arrow-expand" }}</v-icon>
          </button>
          <button v-if="!mobile" type="button" :title="$t('chat.detach')" :aria-label="$t('chat.detach')" @click="detach">
            <v-icon size="18">mdi-open-in-new</v-icon>
          </button>
        </div>
      </header>

      <div v-if="mode === 'detached'" class="chat-dock-detached">
        <v-icon size="28">mdi-dock-window</v-icon>
        <p>{{ $t("chat.detachedHere") }}</p>
        <button type="button" class="chat-dock-bring-back" @click="bringBack">{{ $t("chat.bringBack") }}</button>
      </div>
      <ChatRoom v-else room="global" class="chat-dock-room" />
    </section>
  </div>
</template>

<script setup>
import { useDisplay } from "vuetify";

const { mobile } = useDisplay();

// docked: in the sidebar · expanded: large overlay on this page · detached: own browser window
const mode = ref("docked");
let popup = null;
let popupWatcher = null;

function detach() {
  popup = window.open("/chat", "brjogando-chat", "popup,width=440,height=720");
  if (!popup) {
    // Pop-up blocked: expanding is the closest thing we can do.
    mode.value = "expanded";
    return;
  }
  mode.value = "detached";
  clearInterval(popupWatcher);
  // Re-dock when the visitor closes the chat window.
  popupWatcher = setInterval(() => {
    if (popup.closed) bringBack();
  }, 1000);
}

function bringBack() {
  clearInterval(popupWatcher);
  if (popup && !popup.closed) popup.close();
  popup = null;
  mode.value = "docked";
}

onBeforeUnmount(() => clearInterval(popupWatcher));
</script>

<style lang="scss" scoped>
/* Fills the space the page gives it (the home sidebar sets the size). */
.chat-dock {
  width: 100%;
  height: 100%;
  min-height: 0;
}

.chat-dock-panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  font-family: var(--brj-font);

  &.is-expanded {
    position: fixed;
    top: 50%;
    left: 50%;
    z-index: 1901;
    width: min(760px, calc(100vw - 32px));
    height: min(800px, calc(100dvh - 64px));
    transform: translate(-50%, -50%);
    box-shadow: var(--brj-shadow);
  }
}

.mobile .chat-dock-panel.is-expanded {
  width: 100vw;
  height: 100dvh;
  border-radius: 0;
}

// Below Vuetify overlays (2000+), so a match opened from a mention shows on top.
.chat-dock-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1900;
  background: rgba(0, 0, 0, 0.45);
}

.chat-dock-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 4px;
  padding: 10px 6px 8px 12px;
  background: var(--brj-flag-blue);
  color: var(--brj-white);

  h2 {
    margin: 0;
    font-size: var(--brj-text-small);
    font-weight: var(--brj-weight-bold);
    line-height: 1.3;
  }

  p {
    margin: 0;
    font-size: var(--brj-text-caption);
    opacity: 0.8;
  }
}

.chat-dock-title {
  min-width: 0;
}

.chat-dock-actions {
  display: flex;
  flex-shrink: 0;

  button {
    display: inline-flex;
    padding: 4px;
    border: 0;
    border-radius: var(--brj-radius-md);
    background: none;
    color: inherit;
    cursor: pointer;

    &:hover {
      background: rgba(255, 255, 255, 0.15);
    }

    &:focus-visible {
      outline: 2px solid var(--brj-flag-yellow);
    }
  }
}

.chat-dock-room {
  flex: 1;
  min-height: 0;
}

.chat-dock-detached {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  color: var(--brj-smoke);
  font-size: var(--brj-text-small);
  text-align: center;

  p {
    margin: 0;
  }
}

.chat-dock-bring-back {
  border: 0;
  background: none;
  color: var(--brj-flag-blue);
  font: inherit;
  font-weight: var(--brj-weight-bold);
  cursor: pointer;
}

[data-theme="dark"] .chat-dock-panel {
  background: #151515;
}

[data-theme="dark"] .chat-dock-header {
  background: #1565c0;
}

[data-theme="dark"] .chat-dock-bring-back {
  color: #90caf9;
}
</style>
