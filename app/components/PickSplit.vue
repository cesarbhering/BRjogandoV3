<template>
  <!-- "62% ▬▬▬▬▬ 38%": how predictions are split, on a match card. Nothing with too few picks (usePickSplits).
       Takes the text colour of where it is. The card's own label says it to screen readers. -->
  <span v-if="split" class="pick-split" aria-hidden="true" :title="$t('predictions.splitTitle', split.total)">
    <span :class="{ ahead: split.percents[0] > 50 }">{{ split.percents[0] }}%</span>
    <span class="track"><span class="fill" :style="{ width: `${split.percents[0]}%` }" /></span>
    <span :class="{ ahead: split.percents[1] > 50 }">{{ split.percents[1] }}%</span>
  </span>
</template>

<script setup>
const props = defineProps({ match: { type: Object, required: true } });
const { pickSplit } = usePickSplits();
const split = computed(() => pickSplit(props.match));
</script>

<style scoped>
.pick-split {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
}

.ahead {
  font-weight: var(--brj-weight-bold);
}

/* First side in green, second in yellow: the flag's colours, never a team's. */
.track {
  flex: 1;
  height: 5px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--brj-flag-yellow);
}

.fill {
  display: block;
  height: 100%;
  border-right: 2px solid var(--brj-white);
  background: var(--brj-flag-green);
  transition: width 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}

@media (prefers-reduced-motion: reduce) {
  .fill {
    transition: none;
  }
}
</style>
