<template>
  <!-- A chat in its own window (composables/useChatWindow.js): the global chat at /chat, a match's
       chat at /chat?room=match:<id>, a player's at /chat?room=player:<id>, a UFC event's at /chat?room=ufc:<id>, or
       a surf event's at /chat?room=surf:<key>. -->
  <v-app>
    <div class="chat-window">
      <header class="chat-window-header">
        <template v-if="matchId">
          <h1>{{ matchTitle || $t("chat.matchTitle") }}</h1>
          <p>{{ matchSubtitle }}</p>
        </template>
        <template v-else-if="playerId">
          <h1>{{ player?.name || $t("chat.playerTitle") }}</h1>
          <p>{{ playerSubtitle }}</p>
        </template>
        <template v-else-if="ufcId">
          <h1>{{ ufcEvent ? ufcTitle(ufcEvent.title, locale) : $t("ufc.chat") }}</h1>
          <p>{{ ufcEvent ? ufcPlace(ufcEvent, locale) : "" }}</p>
        </template>
        <template v-else-if="surfKey">
          <h1>{{ surfEvent?.name || $t("surf.chat") }}</h1>
          <p>{{ surfEvent?.location }}</p>
        </template>
        <template v-else>
          <h1>{{ $t("chat.globalTitle") }}</h1>
          <p>{{ $t("chat.globalHint") }}</p>
        </template>
      </header>
      <ChatRoom :room="room" :match="match" class="chat-window-room" />
    </div>
    <ModalsMatchModalHost />
  </v-app>
</template>

<script setup>
import { useGamesStore } from "~/stores/games";
import { surfRoom, surfRoomKey } from "#shared/utils/surf";
import { ufcPlace, ufcTitle } from "#shared/utils/ufc";

definePageMeta({ layout: false });

const { t, locale } = useI18n();
const route = useRoute();

// ?room= is "match:<id>", "player:<id>" (PandaScore ids), "ufc:<id>" or "surf:<key>"; anything
// else is the global chat.
const roomParts = computed(() => String(route.query.room || "").match(/^(match|player|ufc):(\d{1,12})$/));
const ufcId = computed(() => (roomParts.value?.[1] === "ufc" ? Number(roomParts.value[2]) : null));
const matchId = computed(() => (roomParts.value?.[1] === "match" ? Number(roomParts.value[2]) : null));
const playerId = computed(() => (roomParts.value?.[1] === "player" ? Number(roomParts.value[2]) : null));
const surfKey = computed(() => surfRoomKey(route.query.room));
const room = computed(() => {
  if (surfKey.value) return surfRoom(surfKey.value);
  return roomParts.value ? `${roomParts.value[1]}:${roomParts.value[2]}` : "global";
});

// A player room shows the player's name and team.
const player = ref(null);
onMounted(async () => {
  if (!playerId.value) return;
  try {
    player.value = (await $fetch(`/api/players/${playerId.value}`)).player;
  } catch {}
});
// An event's room shows the event and where it is.
const ufcEvent = ref(null);
onMounted(async () => {
  if (ufcId.value) ufcEvent.value = await $fetch(`/api/ufc/${ufcId.value}`).catch(() => null);
});
const surfEvent = ref(null);
onMounted(async () => {
  if (surfKey.value) surfEvent.value = await $fetch(`/api/surf/${surfKey.value}`).catch(() => null);
});
const playerSubtitle = computed(() =>
  player.value ? [player.value.team?.name, player.value.videogame?.name].filter(Boolean).join(" · ") : ""
);

// Applies the visitor's light/dark choice, which the site header does on other pages.
useDarkMode();

// Mentions need the match lists.
const gamesStore = useGamesStore();
onBeforeMount(() => {
  gamesStore.fetchRunningMatches();
  gamesStore.fetchUpcomingMatches();
  gamesStore.fetchPastMatches();
  // A match room needs its match (title, and the phase saved with each message), even when it
  // is in none of the lists.
  if (matchId.value) gamesStore.fetchMatch(matchId.value);
});

// Live scores in mentions and the match header, while the window is open.
let stopLiveUpdates = null;
onMounted(() => (stopLiveUpdates = gamesStore.startLiveUpdates()));
onBeforeUnmount(() => stopLiveUpdates?.());

const match = computed(() => {
  if (!matchId.value) return null;
  const lists = [gamesStore.runningMatches, gamesStore.upcomingMatches, gamesStore.pastMatches, gamesStore.linkedMatches];
  for (const list of lists) {
    const found = list.find((m) => m.id === matchId.value);
    if (found) return found;
  }
  return null;
});

const matchTitle = computed(() => match.value?.opponents?.map((o) => o.opponent?.acronym || o.opponent?.name).join(" vs ") || "");
const matchSubtitle = computed(() =>
  match.value ? [match.value.videogame?.name, match.value.league?.name].filter(Boolean).join(" · ") : ""
);

useHead({
  // The detached chat window is a tool, not a page to land on from search.
  meta: [{ name: "robots", content: "noindex, nofollow" }],
  title: () => {
    if (matchId.value) return `${matchTitle.value || t("chat.matchTitle")} · BRjogando`;
    if (playerId.value) return `${player.value?.name || t("chat.playerTitle")} · BRjogando`;
    if (ufcId.value) return `${ufcEvent.value ? ufcTitle(ufcEvent.value.title, locale.value) : t("ufc.chat")} · BRjogando`;
    if (surfKey.value) return `${surfEvent.value?.name || t("surf.chat")} · BRjogando`;
    return `${t("chat.globalTitle")} · BRjogando`;
  },
});
</script>

<style lang="scss" scoped>
.chat-window {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  font-family: var(--brj-font);
}

.chat-window-header {
  padding: 12px 16px 10px;
  background: var(--brj-flag-blue);
  color: var(--brj-white);

  h1 {
    margin: 0;
    font-size: var(--brj-text-body);
    font-weight: var(--brj-weight-bold);
  }

  p {
    margin: 0;
    font-size: var(--brj-text-caption);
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
