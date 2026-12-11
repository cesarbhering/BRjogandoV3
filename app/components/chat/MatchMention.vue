<template>
  <button
    type="button"
    class="match-mention"
    :class="[`is-${state}`, { 'is-unlisted': !match }]"
    :title="title"
    @click="open(mention.matchId)"
  >
    <Icon :icon="gameIcon(mention.game)" class="mention-game" />
    <span class="mention-teams">{{ teams[0] }}<span class="mention-vs">×</span>{{ teams[1] }}</span>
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

// mention is the snapshot saved with the message (see utils/chatMentions.js).
const props = defineProps({
  mention: { type: Object, required: true },
});

const gamesStore = useGamesStore();
const { open } = useMatchModal();
const { formatDate } = useFormatDate();
const { t } = useI18n();

// The live match, when it is still in one of the lists. Otherwise the snapshot is shown as is;
// clicking still opens the modal, which loads the match by id (see MatchModalHost).
const match = computed(() =>
  [...gamesStore.runningMatches, ...gamesStore.upcomingMatches, ...gamesStore.pastMatches].find(
    (m) => m.id === props.mention.matchId
  )
);

const state = computed(() => match.value?.status || "unknown");

const teams = computed(() => {
  const opponents = match.value?.opponents;
  if (opponents?.length === 2) return opponents.map((o) => o.opponent.acronym || o.opponent.name);
  return props.mention.teams;
});

const score = computed(() => {
  const results = match.value?.results;
  if (!results || results.length !== 2) return "";
  return results.map((r) => r.score).join("–");
});

const title = computed(() => {
  const label = [props.mention.game, props.mention.league].filter(Boolean).join(" · ");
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
