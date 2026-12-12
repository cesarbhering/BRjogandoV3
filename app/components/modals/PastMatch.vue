<template>
  <!-- A past match's result, game by game. Opens on top of the match modal from "Head-to-head"
       (components/modals/HeadToHead.vue); closing it returns to the match underneath. -->
  <v-card class="past-match" :class="{ mobile }">
    <button type="button" class="past-close" :aria-label="$t('match.close')" :title="$t('match.close')" @click="emit('close')">
      <v-icon size="22">mdi-close</v-icon>
    </button>

    <div v-if="loading" class="past-loading">
      <v-progress-circular indeterminate color="primary" />
    </div>
    <p v-else-if="!match" class="past-error">{{ $t("match.pastMatchError") }}</p>

    <template v-else>
      <header class="past-header">
        <h3 class="past-title">{{ [match.league.name, match.serie].filter(Boolean).join(" · ") }}</h3>
        <p class="past-date">{{ formatDate(match.beginAt) }}</p>
        <ModalsTournamentInfo :match-info="{ tournament: match.tournament }" />
      </header>

      <!-- Final score -->
      <div class="past-score">
        <div v-for="(team, index) in teams" :key="team.id" class="past-team" :class="[`side-${index}`, { won: team.id === match.winnerId }]">
          <img v-if="team.imageUrl || team.location" :src="teamLogoThumb(team.imageUrl, team.location)" alt="" class="past-logo" />
          <TeamInitials v-else class="past-logo" :name="team.name" />
          <span class="past-name">{{ team.name }}</span>
        </div>
        <div class="past-result">
          <span :class="{ won: teams[0]?.id === match.winnerId }">{{ match.scores[teams[0]?.id] ?? 0 }}</span>
          <span class="past-colon">:</span>
          <span :class="{ won: teams[1]?.id === match.winnerId }">{{ match.scores[teams[1]?.id] ?? 0 }}</span>
        </div>
      </div>
      <p v-if="match.forfeit" class="past-note">{{ $t("match.forfeit") }}</p>
      <p v-else-if="match.draw" class="past-note">{{ $t("match.draw") }}</p>

      <!-- Game by game -->
      <section v-if="match.games.length" class="past-games">
        <h4>{{ $t("match.gameByGame") }}</h4>
        <ol>
          <li v-for="game in match.games" :key="game.position" class="past-game">
            <span class="game-number">{{ $t("match.gameNumber", { n: game.position }) }}</span>
            <span v-if="game.status !== 'finished'" class="game-winner muted">{{ $t("match.notPlayed") }}</span>
            <span v-else class="game-winner">
              <img
                v-if="winnerOf(game)?.imageUrl || winnerOf(game)?.location"
                :src="teamLogoThumb(winnerOf(game).imageUrl, winnerOf(game).location)"
                alt=""
                class="game-logo"
              />
              {{ winnerOf(game)?.acronym || winnerOf(game)?.name || "–" }}
              <span v-if="game.forfeit" class="muted">({{ $t("match.forfeitShort") }})</span>
            </span>
            <span class="game-length">{{ duration(game.length) }}</span>
          </li>
        </ol>
      </section>
    </template>
  </v-card>
</template>

<script setup>
const props = defineProps({
  matchId: { type: Number, required: true },
  mobile: { type: Boolean, default: false },
});
const emit = defineEmits(["close"]);

const { teamLogoThumb } = useLogos();
const { formatDate } = useFormatDate();

const match = ref(null);
const loading = ref(true);

watch(
  () => props.matchId,
  async (id) => {
    loading.value = true;
    match.value = null;
    try {
      match.value = (await $fetch(`/api/matches/${id}/summary`)).match;
    } catch {
      match.value = null;
    } finally {
      loading.value = false;
    }
  },
  { immediate: true }
);

const teams = computed(() => match.value?.opponents || []);
const winnerOf = (game) => teams.value.find((team) => team.id === game.winnerId);

// Seconds -> "52:35", or "1:02:35" past an hour.
function duration(seconds) {
  if (!seconds) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
</script>

<style lang="scss" scoped>
.past-match {
  position: relative;
  padding: 20px 24px 24px;
  font-family: var(--brj-font);

  &.mobile {
    padding: 16px;
  }
}

.past-close {
  position: absolute;
  top: 8px;
  right: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--brj-smoke);
  cursor: pointer;

  .v-icon {
    color: inherit;
  }

  &:hover,
  &:focus-visible {
    background: var(--brj-cold-gray);
  }
}

.past-loading {
  display: flex;
  justify-content: center;
  padding: 48px 0;
}

.past-error {
  margin: 32px 0;
  color: var(--brj-fog);
  text-align: center;
}

.past-header {
  padding: 0 36px;
  text-align: center;
}

.past-title {
  margin: 0;
  font-size: var(--brj-text-subtitle);
  font-weight: var(--brj-weight-bold);
}

.past-date {
  margin: 4px 0 0;
  color: var(--brj-smoke);
  font-size: var(--brj-text-small);
}

.past-score {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 16px;
  align-items: center;
  margin: 20px 0 8px;

  .past-result {
    grid-column: 2;
    grid-row: 1;
  }

  .side-0 {
    grid-column: 1;
    grid-row: 1;
    justify-content: flex-end;
    text-align: right;
  }

  .side-1 {
    grid-column: 3;
    grid-row: 1;
    flex-direction: row-reverse;
    justify-content: flex-end;
  }
}

.past-team {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
  color: var(--brj-smoke);

  &.won {
    color: var(--brj-fake-black);
    font-weight: var(--brj-weight-bold);
  }
}

.past-logo {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  object-fit: contain;
}

.past-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.past-result {
  font-size: 28px;
  font-weight: var(--brj-weight-black);
  white-space: nowrap;

  .won {
    color: var(--brj-flag-green);
  }
}

.past-colon {
  margin: 0 6px;
  color: var(--brj-fog);
}

.past-note {
  margin: 0;
  color: var(--brj-smoke);
  font-size: var(--brj-text-caption);
  text-align: center;
}

.past-games {
  margin-top: 16px;

  h4 {
    margin: 0 0 6px;
    font-size: var(--brj-text-body);
  }

  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }
}

.past-game {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 8px 0;
  font-size: var(--brj-text-small);

  &:not(:last-child) {
    border-bottom: 1px solid var(--brj-cold-gray);
  }
}

.game-number {
  color: var(--brj-smoke);
}

.game-winner {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
  font-weight: var(--brj-weight-bold);
}

.game-logo {
  width: 20px;
  height: 20px;
  object-fit: contain;
}

.game-length {
  color: var(--brj-smoke);
  font-variant-numeric: tabular-nums;
}

.muted {
  color: var(--brj-fog);
  font-weight: var(--brj-weight-regular);
}

[data-theme="dark"] {
  .past-team.won {
    color: #fff;
  }

  .past-game:not(:last-child) {
    border-color: #2f2f2f;
  }

  .past-close:hover,
  .past-close:focus-visible {
    background: #2a2a2a;
  }
}
</style>
