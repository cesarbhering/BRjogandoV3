<template>
  <!-- Round by round: one round at a time, picked from chips (a carousel with arrows when they don't
       fit; opens on the open match's round), with roomy match cards. Below, who is still standing and
       who is out. Group stages pick a day instead, with the standings under it. -->
  <div class="road-c">
    <ModalsRoadStages :stages="r.road.value.stages" :r="r" />

    <template v-if="r.road.value.kind === 'bracket'">
      <v-slide-group v-model="selected" class="c-chips" show-arrows center-active mandatory :aria-label="$t('road.rounds')">
        <v-slide-group-item v-for="(round, index) in r.rounds.value" :key="round.label" :value="index">
          <button
            type="button"
            class="c-chip"
            :class="{ active: index === selected, here: round === r.currentRound.value, live: round.matches.some((m) => m.status === 'running') }"
            :aria-pressed="index === selected"
            @click="selected = index"
          >
            <span v-if="round.section === 'upper' || round.section === 'lower'" class="c-chip-section">{{ round.section === "upper" ? "U" : "L" }}</span>
            {{ r.columnName(round) }}
            <span class="c-chip-count">{{ doneCount(round) }}/{{ round.matches.length }}</span>
          </button>
        </v-slide-group-item>
      </v-slide-group>

      <div v-if="selectedRound" class="c-list">
        <ModalsRoadMatchBox v-for="m in selectedRound.matches" :key="m.id" :m="m" :r="r" wide />
      </div>

      <div class="c-standing">
        <h5 class="c-standing-title">
          {{ $t("road.stillStanding") }} <span class="c-standing-count">{{ r.standing.value.alive.length }}</span>
        </h5>
        <div class="c-logos">
          <span
            v-for="team in r.standing.value.alive"
            :key="team.id"
            class="c-logo"
            :class="{ mine: r.isInThisMatch(team.id), champion: team.id === r.standing.value.champion }"
            :title="team.name"
          >
            <v-icon v-if="team.id === r.standing.value.champion" size="14" class="c-crown">mdi-crown</v-icon>
            <ModalsRoadTeam :team="team" :size="26" hide-name />
            <span class="c-logo-name">{{ team.acronym }}</span>
          </span>
        </div>
        <template v-if="r.standing.value.out.length">
          <h5 class="c-standing-title is-out">
            {{ $t("road.out") }} <span class="c-standing-count">{{ r.standing.value.out.length }}</span>
          </h5>
          <div class="c-logos is-out">
            <span v-for="team in r.standing.value.out" :key="team.id" class="c-logo" :title="team.name">
              <ModalsRoadTeam :team="team" :size="20" hide-name hide-flag dim />
            </span>
          </div>
        </template>
      </div>
    </template>

    <template v-else>
      <v-slide-group v-model="selected" class="c-chips" show-arrows center-active mandatory :aria-label="$t('road.groupMatches')">
        <v-slide-group-item v-for="(day, index) in r.road.value.days" :key="day.day" :value="index">
          <button
            type="button"
            class="c-chip"
            :class="{ active: index === selected, here: day.matches.some((m) => m.id === r.currentId.value) }"
            :aria-pressed="index === selected"
            @click="selected = index"
          >
            {{ r.dayLabel(day.day) }}
            <span class="c-chip-count">{{ day.matches.length }}</span>
          </button>
        </v-slide-group-item>
      </v-slide-group>
      <div v-if="r.road.value.days[selected]" class="c-list">
        <ModalsRoadMatchBox v-for="m in r.road.value.days[selected].matches" :key="m.id" :m="m" :r="r" wide />
      </div>
      <ModalsRoadStandings v-if="r.standings.value.length" :rows="r.standings.value" :r="r" class="c-table" />
    </template>
  </div>
</template>

<script setup>
const props = defineProps({
  r: { type: Object, required: true },
});

// Opens on the round (or day) of the open match.
const selected = ref(0);
watchEffect(() => {
  const road = props.r.road.value;
  if (!road) return;
  if (road.kind === "bracket") {
    const index = props.r.rounds.value.indexOf(props.r.currentRound.value);
    selected.value = index === -1 ? 0 : index;
  } else {
    const index = road.days.findIndex((day) => day.matches.some((m) => m.id === props.r.currentId.value));
    selected.value = index === -1 ? 0 : index;
  }
});

const selectedRound = computed(() => props.r.rounds.value[selected.value]);
const doneCount = (round) => round.matches.filter((m) => m.status === "finished").length;
</script>

<style lang="scss" scoped>
/* Room around the chips so the "here" dot and focus ring aren't clipped by the carousel. */
.c-chips {
  margin: 0 0 12px;

  :deep(.v-slide-group__content) {
    gap: 6px;
    padding: 5px 4px;
  }

  :deep(.v-slide-group__prev),
  :deep(.v-slide-group__next) {
    min-width: 32px;
    color: var(--a-text);
  }
}

.c-chip {
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
  gap: 6px;
  align-items: center;
  padding: 6px 12px;
  border: 1px solid var(--a-line);
  border-radius: 999px;
  background: var(--a-tile);
  color: var(--a-text);
  font: inherit;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    background: var(--a-tile-hover);
  }

  &.active {
    border-color: var(--a-text);
    background: var(--a-text);
    color: var(--a-bg);
  }

  /* The open match's round carries a blue dot. */
  &.here::after {
    position: absolute;
    top: -2px;
    right: -2px;
    width: 9px;
    height: 9px;
    border: 2px solid var(--a-bg);
    border-radius: 50%;
    background: var(--a-blue);
    content: "";
  }

  &.live:not(.here)::after {
    position: absolute;
    top: -2px;
    right: -2px;
    width: 9px;
    height: 9px;
    border: 2px solid var(--a-bg);
    border-radius: 50%;
    background: var(--a-live);
    content: "";
  }
}

.c-chip-section {
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 4px;
  background: var(--a-tile-hover);
  font-size: 10px;
  font-weight: 800;

  .active & {
    background: color-mix(in srgb, var(--a-bg) 25%, transparent);
  }
}

.c-chip-count {
  opacity: 0.6;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.c-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 14px 10px;
  padding-top: 6px;
}

.c-standing {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--a-line);
}

.c-standing-title {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 0 0 10px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;

  &.is-out {
    margin-top: 12px;
    color: var(--a-muted);
  }
}

.c-standing-count {
  padding: 0 7px;
  border-radius: 999px;
  background: var(--a-tile-hover);
  font-size: 11px;
  letter-spacing: 0;
}

.c-logos {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  &.is-out {
    gap: 4px;
  }
}

.c-logo {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  gap: 3px;
  align-items: center;
  width: 54px;
  padding: 6px 2px;
  border: 1px solid var(--a-line);
  border-radius: 10px;
  background: var(--a-panel);

  .is-out & {
    width: auto;
    padding: 3px;
    border: 0;
    background: none;
  }

  &.mine {
    border-color: var(--a-blue);
  }

  &.champion {
    border-color: var(--a-lead);
  }
}

/* The Brazilian flag sits on the tile's corner instead of beside the crest. */
.c-logo :deep(.road-flag) {
  position: absolute;
  top: 4px;
  right: 4px;
}

.c-crown {
  position: absolute;
  top: -9px;
  color: var(--a-lead);
}

.c-logo-name {
  max-width: 100%;
  overflow: hidden;
  font-size: 10.5px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.c-table {
  margin-top: 16px;
}
</style>
