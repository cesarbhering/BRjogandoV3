<template>
  <button
    type="button"
    class="match-mention"
    :class="[`is-${state}`, { 'is-unlisted': !match, 'has-winner': winner !== -1 }]"
    :title="title"
    @click="open(mention.matchId)"
  >
    <Icon :icon="gameIcon(mention.game)" class="mention-game" />
    <!-- Once it's over, the winner stands out and the other side steps back. -->
    <span class="mention-teams"><span :class="{ won: winner === 0 }">{{ teams[0] }}</span><span class="mention-vs">×</span><span :class="{ won: winner === 1 }">{{ teams[1] }}</span></span>
    <span v-if="state === 'running'" class="mention-status live">
      <span class="live-dot" />{{ score || $t("chat.live") }}
    </span>
    <span v-else-if="state === 'finished'" class="mention-status">{{ score || $t("chat.finished") }}</span>
    <span v-else-if="state === 'not_started'" class="mention-status">{{ formatDate(match.begin_at || match.scheduled_at) }}</span>
  </button>
</template>

<script setup>
import { gameIcon } from "~/utils/gameIcon";
import { useGamesStore } from "~/stores/games";
import { scoreOf } from "~/utils/schedule";

// mention is the snapshot saved with the message (see utils/chatMentions.js).
const props = defineProps({
  mention: { type: Object, required: true },
});

const gamesStore = useGamesStore();
const { open } = useMatchModal();
const { formatDate } = useFormatDate();
const { t } = useI18n();

// The match as it is now: from the page's lists, or from our server once it left them (a result stays there
// only a few days). Until it's known, or when it isn't, the snapshot is shown as is; clicking still opens the
// modal, which loads the match by id (see MatchModalHost).
const { found, need } = useMentionedMatches();
const listed = computed(() =>
  [...gamesStore.runningMatches, ...gamesStore.upcomingMatches, ...gamesStore.pastMatches].find(
    (m) => m.id === props.mention.matchId
  )
);
const match = computed(() => listed.value || found.value[props.mention.matchId]);
// Not before the lists had their chance to have it.
const listsLoaded = computed(() => gamesStore.hasFullLists && gamesStore.loaded.past);
onMounted(() =>
  watch([listed, listsLoaded], ([isListed, loaded]) => !isListed && loaded && need(props.mention.matchId), { immediate: true })
);

// Which side won (0 or 1), or -1: not over, a draw, or unknown.
const winner = computed(() => {
  const { status, winner_id: id, opponents } = match.value || {};
  return status === "finished" && id ? opponents.findIndex((o) => o.opponent?.id === id) : -1;
});

const state = computed(() => match.value?.status || "unknown");

const teams = computed(() => {
  const opponents = match.value?.opponents;
  if (opponents?.length === 2) return opponents.map((o) => o.opponent.acronym || o.opponent.name);
  return props.mention.teams;
});

const score = computed(() => {
  const results = match.value?.results;
  if (!results || results.length !== 2) return "";
  // In the order of the teams, which isn't always the results' order.
  return `${scoreOf(match.value, 0)}–${scoreOf(match.value, 1)}`;
});

const title = computed(() => {
  const label = [props.mention.game, props.mention.league].filter(Boolean).join(" · ");
  if (winner.value !== -1) return `${label} · ${t("chat.won", { team: teams.value[winner.value] })}`;
  return match.value ? label : `${label} (${t("chat.matchUnlisted")})`;
});
</script>

<style lang="scss" scoped>
.match-mention {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  margin: 0 1px;
  padding: 0 7px 0 5px;
  border-radius: var(--brj-radius-pill);
  border: 1px solid rgba(0, 39, 118, 0.25);
  background: rgba(0, 39, 118, 0.08);
  color: var(--brj-flag-blue);
  font: var(--brj-weight-bold) var(--brj-text-small) / 1.6 var(--brj-font);
  vertical-align: baseline;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s;

  &:hover:not(:disabled) {
    background: rgba(0, 39, 118, 0.16);
  }

  &:focus-visible {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: 1px;
  }

  &.is-running {
    border-color: rgba(211, 47, 47, 0.35);
  }

  &.is-unlisted {
    opacity: 0.75;
  }
}

.mention-game {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
}

.mention-vs {
  margin: 0 3px;
  opacity: 0.6;
  font-weight: var(--brj-weight-regular);
}

.mention-teams {
  overflow: hidden;
  text-overflow: ellipsis;
}

.has-winner .mention-teams {
  font-weight: var(--brj-weight-regular);

  > span:not(.won) {
    opacity: 0.7;
  }

  > .won {
    font-weight: var(--brj-weight-black);
  }
}

.mention-status {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding-left: 5px;
  border-left: 1px solid currentColor;
  font-weight: var(--brj-weight-regular);
  font-variant-numeric: tabular-nums;
  opacity: 0.85;

  &.live {
    color: var(--brj-error);
    opacity: 1;
  }
}

.live-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  animation: pulse 1.6s ease-in-out infinite;
}

@keyframes pulse {
  50% {
    opacity: 0.3;
  }
}

@media (prefers-reduced-motion: reduce) {
  .live-dot {
    animation: none;
  }
}

[data-theme="dark"] .match-mention {
  border-color: rgba(144, 202, 249, 0.35);
  background: rgba(144, 202, 249, 0.12);
  color: #90caf9;

  &:hover:not(:disabled) {
    background: rgba(144, 202, 249, 0.22);
  }

  .mention-status.live {
    color: #ff6b6b;
  }
}
</style>
