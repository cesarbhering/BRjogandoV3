<template>
  <!-- "Road to the title" in the match modal: the stage this match belongs to, round by round
       (modals/road/Ladder.vue, chosen on 2026-12-11 over a full bracket and a path view). Data and
       reasoning in useRoad. -->
  <div class="road">
    <div v-if="r.loading.value" class="road-loading"><v-progress-circular indeterminate size="24" width="2" /></div>
    <v-expand-transition>
      <div v-if="!r.loading.value">
        <p v-if="r.failed.value" class="road-note">{{ $t("road.failed") }}</p>
        <p v-else-if="isEmpty" class="road-note">{{ $t("road.empty") }}</p>
        <ModalsRoadLadder v-else :r="r" />
      </div>
    </v-expand-transition>
  </div>
</template>

<script setup>
const props = defineProps({
  matchInfo: { type: Object, required: true },
});
const r = useRoad(() => props.matchInfo);

const isEmpty = computed(() => {
  const road = r.road.value;
  if (!road) return true;
  if (road.kind === "bracket") return !road.rounds.length;
  return !road.standings.length && !road.days.length;
});
</script>

<style lang="scss" scoped>
.road-loading {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}

.road-note {
  margin: 0;
  color: var(--a-muted);
  font-size: 13px;
}
</style>
