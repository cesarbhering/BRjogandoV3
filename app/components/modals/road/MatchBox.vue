<template>
  <!-- One match of the bracket or of a group: two rows (team, score), the winner in bold.
       Another match opens in the modal; the open one is outlined as "This match". -->
  <component
    :is="clickable ? 'button' : 'div'"
    :type="clickable ? 'button' : undefined"
    class="road-box"
    :class="{ current, live: m.status === 'running', finished: m.status === 'finished', wide, clickable }"
    :title="clickable ? m.name : undefined"
    @click="clickable && open(m.id)"
  >
    <span v-if="current" class="road-box-tag">{{ $t("road.thisMatch") }}</span>
    <span v-else-if="m.status === 'running'" class="road-box-tag is-live"><span class="road-live-dot" />{{ $t("road.now") }}</span>
    <span v-else-if="today" class="road-box-tag is-today">{{ $t("road.today") }}</span>
    <span
      v-for="index in [0, 1]"
      :key="index"
      class="road-box-row"
      :class="{
        win: m.winnerId && m.opponents[index]?.id === m.winnerId,
        lose: m.winnerId && m.opponents[index] && m.opponents[index].id !== m.winnerId,
        mine: m.opponents[index] && r.isInThisMatch(m.opponents[index].id),
      }"
    >
      <ModalsRoadTeam :team="m.opponents[index]" :label="m.opponents[index] ? '' : r.slotLabel(m, index)" :size="18" />
      <span class="road-box-score">{{ scoreText(index) }}</span>
    </span>
    <span v-if="wide" class="road-box-meta">
      <span>{{ r.shortName(m) }}</span>
      <span v-if="m.bestOf">{{ $t("matchView.bestOf", { n: m.bestOf }) }}</span>
      <span v-if="m.status === 'not_started' && m.beginAt">{{ formatDate(m.beginAt) }}</span>
    </span>
  </component>
</template>

<script setup>
const props = defineProps({
  m: { type: Object, required: true },
  r: { type: Object, required: true }, // useRoad()
  wide: { type: Boolean, default: false },
});
const { open } = useMatchModal();
const { formatDate } = useFormatDate();
const { t } = useI18n();

const current = computed(() => props.m.id === props.r.currentId.value);
// Still to be played later today, in the visitor's time zone.
const today = computed(() => {
  if (props.m.status !== "not_started" || !props.m.beginAt) return false;
  return new Date(props.m.beginAt).toDateString() === new Date().toDateString();
});
const clickable = computed(() => !current.value && props.m.opponents.every(Boolean));

function scoreText(index) {
  const team = props.m.opponents[index];
  if (!team || props.m.status === "not_started") return "";
  if (props.m.forfeit && props.m.winnerId === team.id) return t("cards.forfeit");
  return team.score ?? "";
}
</script>

<style lang="scss" scoped>
.road-box {
  position: relative;
  box-sizing: border-box; /* width: 100% includes the padding, or the box overflows its column */
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  min-width: 0;
  padding: 6px 8px;
  border: 1px solid var(--a-line);
  border-radius: 8px;
  background: var(--a-panel);
  color: var(--a-text);
  font: inherit;
  font-size: 12.5px;
  text-align: left;

  &.clickable {
    cursor: pointer;

    &:hover,
    &:focus-visible {
      border-color: color-mix(in srgb, var(--a-text) 35%, transparent);
    }
  }

  &.current {
    border-color: var(--a-blue);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--a-blue) 30%, transparent);
  }

  &.live:not(.current) {
    border-color: color-mix(in srgb, var(--a-live) 60%, transparent);
  }
}

.road-box-tag {
  position: absolute;
  top: -8px;
  right: 8px;
  display: inline-flex;
  gap: 4px;
  align-items: center;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--a-blue);
  color: #fff;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  line-height: 15px;
  text-transform: uppercase;

  &.is-live {
    background: var(--a-live);
  }

  /* Solid Brazil yellow, so it reads over the box border in both themes. */
  &.is-today {
    background: var(--brj-flag-yellow);
    color: #0b1530;
  }
}

.road-live-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentcolor;
  animation: road-pulse 1.4s ease-in-out infinite;
}

@keyframes road-pulse {
  50% {
    opacity: 0.3;
  }
}

.road-box-row {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  min-width: 0;

  &.win {
    font-weight: 700;
  }

  &.lose {
    color: var(--a-muted);
  }

  /* The two teams of the open match, wherever they appear. */
  &.mine :deep(.road-team-name) {
    color: var(--a-lead);
  }
}

.road-box-score {
  flex-shrink: 0;
  min-width: 14px;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.road-box-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-top: 3px;
  color: var(--a-muted);
  font-size: 11px;
}
</style>
