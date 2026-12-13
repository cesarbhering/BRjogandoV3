<template>
  <!-- "Who wins?": one button per side. After picking (or once it's closed), how everyone's picks are split; when
       the match ends, whether this visitor was right. Used in the match modal, on a match's page and on /palpites.
       Takes its colours from where it is. -->
  <section v-if="sides && (open || (state && (started || state.total)))" class="prediction" :class="[`is-${outcome}`, { compact }]" :aria-label="$t('predictions.title')">
    <p v-if="!compact || state?.mine" class="question" aria-live="polite">
      <v-icon v-if="outcome === 'hit'" size="18" aria-hidden="true">mdi-check-decagram</v-icon>
      {{ headline }}
    </p>
    <!-- Closed without a single pick: only the line above says so. -->
    <div v-if="open || state.total" class="sides">
      <button
        v-for="side in sides"
        :key="side.id"
        type="button"
        class="side"
        :class="{ 'is-mine': state?.mine === side.id, 'is-winner': match.winner_id === side.id }"
        :disabled="!canPick"
        :aria-pressed="state?.mine === side.id"
        :aria-label="label(side)"
        @click="choose(side.id)"
      >
        <span v-if="side.percent != null" class="bar" :style="{ width: `${side.percent}%` }" aria-hidden="true" />
        <span class="logo">
          <img v-if="side.image" :src="side.image" alt="" />
          <TeamInitials v-else :name="side.name" />
        </span>
        <span class="name">{{ side.short }}</span>
        <v-icon v-if="state?.mine === side.id" size="16" class="check" aria-hidden="true">mdi-check-bold</v-icon>
        <span v-if="side.percent != null" class="percent">{{ side.percent }}%</span>
      </button>
    </div>
    <p v-if="note" class="note">{{ note }}</p>
  </section>
</template>

<script setup>
import { isOpenForPicks, outcomeOf, splitOf } from "#shared/utils/predictions";

const props = defineProps({
  match: { type: Object, required: true },
  compact: { type: Boolean, default: false }, // in a list: no question until there is something to say
});

const { t } = useI18n();
const { states, load, pick } = usePredictions();
const { opponentImage } = useLogos();
const { show } = useToast();
const { initialNow } = useClientTime();

const state = computed(() => states.value[props.match.id] || null);

// Closes by itself at the scheduled start.
const now = ref(initialNow());
let timer = null;
onMounted(() => {
  now.value = Date.now();
  timer = setInterval(() => (now.value = Date.now()), 10_000);
});
onBeforeUnmount(() => clearInterval(timer));
const open = computed(() => isOpenForPicks(props.match, now.value));
// Closed, but not over: still shown, even without any pick, so people find out that predictions exist.
const started = computed(() => !open.value && ["not_started", "running"].includes(props.match.status));

// Again when it closes: then everyone sees the split.
const mounted = ref(false);
onMounted(() => (mounted.value = true));
watch(
  () => [mounted.value, props.match.id, open.value],
  ([ready, id, isOpen], [, oldId] = []) => {
    if (ready && (id !== oldId || !state.value || state.value.open !== isOpen)) load(id);
  },
  { immediate: true }
);

const sides = computed(() => {
  const opponents = (props.match.opponents || []).filter((o) => o?.opponent?.id);
  if (opponents.length !== 2) return null;
  const split = splitOf(state.value?.counts, props.match);
  return opponents.map((entry, index) => ({
    id: entry.opponent.id,
    name: entry.opponent.name,
    short: entry.opponent.acronym || entry.opponent.name,
    image: opponentImage(entry),
    percent: split ? split.percents[index] : null,
  }));
});

const outcome = computed(() => (state.value?.mine ? outcomeOf(props.match, state.value.mine) : "none"));
const mine = computed(() => sides.value?.find((side) => side.id === state.value?.mine));
const headline = computed(() => {
  if (outcome.value === "hit") return t("predictions.hit");
  if (outcome.value === "miss") return t("predictions.miss", { team: mine.value?.short });
  if (outcome.value === "void") return t("predictions.void");
  if (mine.value) return t("predictions.picked", { team: mine.value.short });
  if (open.value) return t("predictions.question");
  return state.value?.total ? t("predictions.everyone") : t("predictions.closed");
});
const note = computed(() => {
  const parts = [];
  if (state.value?.total) parts.push(t("predictions.total", state.value.total));
  if (open.value && mine.value) parts.push(t("predictions.canChange"));
  else if (open.value && !props.compact && !state.value?.counts) parts.push(t("predictions.hidden"));
  if (mine.value && !props.compact && outcome.value === "pending") parts.push(t("predictions.inChat"));
  return parts.join(" · ");
});
const label = (side) => [open.value ? t("predictions.pickLabel", { team: side.name }) : side.name, side.percent != null ? `${side.percent}%` : null].filter(Boolean).join(", ");

const sending = ref(false);
const hydrated = useHydrated();
const canPick = computed(() => open.value && hydrated.value);
async function choose(side) {
  if (sending.value || state.value?.mine === side) return;
  sending.value = true;
  const error = await pick(props.match.id, side);
  sending.value = false;
  if (error) show(t(`predictions.errors.${error}`), { icon: "mdi-alert-circle-outline" });
}
</script>

<style lang="scss" scoped>
.prediction {
  --p-good: #007a2e;
  --p-line: color-mix(in srgb, currentcolor 18%, transparent);

  font-family: var(--brj-font);
}

.question {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
  margin: 0 0 10px;
  font-weight: var(--brj-weight-bold);
  text-align: center;

  .is-hit > & {
    color: var(--p-good);
  }
}

.question:last-child {
  margin-bottom: 0;
}

.sides {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}

.side {
  position: relative;
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  min-height: 48px;
  overflow: hidden;
  padding: 6px 12px;
  border: 2px solid var(--p-line);
  border-radius: var(--brj-radius-lg);
  background: none;
  color: inherit;
  font: inherit;
  font-weight: var(--brj-weight-bold);
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;

  > * {
    position: relative;
  }

  &:disabled {
    cursor: default;
  }

  &:hover:not(:disabled) {
    border-color: var(--brj-flag-green);
    background: color-mix(in srgb, var(--brj-flag-green) 8%, transparent);
  }

  &:focus-visible {
    outline: 2px solid var(--brj-flag-green);
    outline-offset: 2px;
  }

  &.is-mine {
    border-color: var(--brj-flag-yellow);
  }

  .is-hit &.is-mine {
    border-color: var(--brj-flag-green);
  }
}

/* How many picked this side: the button fills up from the left. */
.bar {
  position: absolute;
  inset: 0 auto 0 0;
  background: color-mix(in srgb, currentcolor 9%, transparent);
  transition: width 0.5s cubic-bezier(0.4, 0, 0.2, 1);

  .is-mine > & {
    background: color-mix(in srgb, var(--brj-flag-yellow) 38%, transparent);
  }
}

.logo {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 28px;
  height: 28px;

  img {
    width: 100%;
    height: 100%;
    min-height: 0;
    object-fit: contain;
  }
}

.name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.percent {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}

.note {
  margin: 8px 0 0;
  font-size: var(--brj-text-caption);
  text-align: center;
  opacity: 0.75;
}

[data-theme="dark"] .prediction {
  --p-good: #4ade80;

  .logo {
    padding: 3px;
    border-radius: 6px;
    background: rgb(255 255 255 / 90%);
    color: var(--brj-alt-blue);
  }
}

/* Phones: the name needs the room; the colour and the line above already say which one is picked. */
@media (max-width: 480px) {
  .side {
    gap: 6px;
    padding: 6px 10px;
  }

  .check {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bar {
    transition: none;
  }
}
</style>
