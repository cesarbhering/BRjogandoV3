<template>
  <!-- The detached chat window, opened by the detach button in components/chat/ChatDock.vue. -->
  <v-app>
    <div class="chat-window">
      <header class="chat-window-header">
        <h1>{{ $t("chat.globalTitle") }}</h1>
        <p>{{ $t("chat.globalHint") }}</p>
      </header>
      <ChatRoom room="global" class="chat-window-room" />
    </div>
    <ModalsMatchModalHost />
  </v-app>
</template>

<script setup>
import { useGamesStore } from "~/store/games";

definePageMeta({ layout: false });

const { t } = useI18n();
useHead({ title: () => `${t("chat.globalTitle")} · BRjogando` });

// Applies the visitor's light/dark choice, which the site header does on other pages.
useDarkMode();

// Mentions need the match lists.
const gamesStore = useGamesStore();
onBeforeMount(() => {
  gamesStore.fetchRunningMatches();
  gamesStore.fetchUpcomingMatches();
  gamesStore.fetchPastMatches();
});
</script>

<style lang="scss" scoped>
.chat-window {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  font-family: "Poppins", sans-serif;
}

.chat-window-header {
  padding: 12px 16px 10px;
  background: #002776;
  color: #fff;

  h1 {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
  }

  p {
    margin: 0;
    font-size: 0.75rem;
    opacity: 0.8;
  }
}

.chat-window-room {
  flex: 1;
  min-height: 0;
}

[data-theme="dark"] .chat-window-header {
  background: #1565c0;
}
</style>
