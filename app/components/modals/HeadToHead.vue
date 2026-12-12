<template>
  <!-- The last finished matches between these two teams (server/api/head-to-head.get.js).
       Each row opens that match's result in a modal on top of this one (ModalsPastMatch). -->
  <section v-if="teams.length === 2" class="h2h-section" :class="{ mobile }">
    <h3 class="section-title">{{ $t("match.headToHead") }}</h3>

    <div v-if="loading" class="h2h-loading">
      <v-progress-circular size="24" width="2" indeterminate color="primary" />
    </div>
    <p v-else-if="failed" class="h2h-empty">{{ $t("match.headToHeadError") }}</p>
    <p v-else-if="!matches.length" class="h2h-empty">{{ $t("match.headToHeadNone") }}</p>

    <template v-else>
      <p class="h2h-summary">
        <span :class="{ leads: wins[0] > wins[1] }">{{ teams[0].acronym || teams[0].name }} {{ wins[0] }}</span>
        <span class="h2h-dash">–</span>
        <span :class="{ leads: wins[1] > wins[0] }">{{ wins[1] }} {{ teams[1].acronym || teams[1].name }}</span>
        <span class="h2h-count">{{ $t("match.headToHeadLast", matches.length) }}</span>
      </p>
      <ul class="h2h-list">
        <li v-for="past in matches" :key="past.id">
          <button type="button" class="h2h-row" @click="pastMatchId = past.id">
            <span class="h2h-date">{{ formatDay(past.beginAt) }}</span>
            <span class="h2h-event">{{ [past.league, past.serie].filter(Boolean).join(" ") }}</span>
            <span class="h2h-score">
              <span :class="{ won: past.winnerId === teams[0].id }">{{ past.scores[teams[0].id] ?? "–" }}</span>
              :
              <span :class="{ won: past.winnerId === teams[1].id }">{{ past.scores[teams[1].id] ?? "–" }}</span>
            </span>
          </button>
        </li>
      </ul>
    </template>

    <v-dialog
      :model-value="pastMatchId != null"
      :max-width="mobile ? undefined : 560"
      :fullscreen="mobile"
      :transition="mobile ? 'dialog-bottom-transition' : undefined"
      scrollable
      @update:model-value="(open) => !open && (pastMatchId = null)"
      @after-leave="settlePastMatch"
    >
      <ModalsPastMatch v-if="shownPastMatchId != null" :match-id="shownPastMatchId" :mobile="mobile" @close="pastMatchId = null" />
    </v-dialog>
  </section>
</template>

<script setup>
const props = defineProps({
  matchInfo: { type: Object, required: true },
  mobile: { type: Boolean, default: false },
});

const { locale } = useI18n();
// The past match shown on top of this modal, if any.
const pastMatchId = ref(null);
// Stays set while the result's dialog closes, so it shrinks away with its content (useLingering).
const { shown: shownPastMatchId, settle: settlePastMatch } = useLingering(pastMatchId);

const teams = computed(() => (props.matchInfo.opponents || []).map((entry) => entry.opponent).filter((team) => team?.id));

const matches = ref([]);
const loading = ref(true);
const failed = ref(false);

onMounted(async () => {
  if (teams.value.length !== 2) return;
  try {
    const { matches: list } = await $fetch("/api/head-to-head", {
      // One-on-one games (StarCraft) have players as opponents, with player ids.
      query: { a: teams.value[0].id, b: teams.value[1].id, kind: props.matchInfo.opponents?.[0]?.type === "Player" ? "player" : undefined },
    });
    // Never list the match that is open (a finished match is its own most recent meeting).
    matches.value = list.filter((past) => past.id !== props.matchInfo.id);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
});

const wins = computed(() =>
  teams.value.map((team) => matches.value.filter((past) => past.winnerId === team.id).length)
);

const formatDay = (value) =>
  value ? new Date(value).toLocaleDateString(locale.value, { day: "2-digit", month: "2-digit", year: "2-digit" }) : "";
</script>

<style lang="scss" scoped>
.h2h-section {
  margin-bottom: 24px;
  font-family: var(--brj-font);
}

.h2h-loading {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}

.h2h-empty {
  margin: 0;
  color: var(--brj-fog);
  font-size: var(--brj-text-caption);
}

.h2h-summary {
  display: flex;
  gap: 8px;
  align-items: baseline;
  margin: 0 0 8px;
  font-weight: var(--brj-weight-bold);

  .leads {
    color: var(--brj-flag-green);
  }
}

.h2h-dash {
  color: var(--brj-fog);
}

.h2h-count {
  margin-left: auto;
  color: var(--brj-fog);
  font-size: var(--brj-text-caption);
  font-weight: var(--brj-weight-regular);
}

.h2h-list {
  margin: 0;
  padding: 0;
  list-style: none;

  li:not(:last-child) {
    border-bottom: 1px solid var(--brj-cold-gray);
  }
}

.h2h-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  width: 100%;
  padding: 8px 4px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-size: var(--brj-text-caption);
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: var(--brj-cold-gray);
  }
}

.h2h-date {
  color: var(--brj-fog);
}

.h2h-event {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.h2h-score {
  font-weight: var(--brj-weight-bold);
  white-space: nowrap;

  .won {
    color: var(--brj-flag-green);
  }
}

[data-theme="dark"] {
  .h2h-list li:not(:last-child) {
    border-color: #2f2f2f;
  }

  .h2h-row:hover,
  .h2h-row:focus-visible {
    background: #2a2a2a;
  }
}
</style>
