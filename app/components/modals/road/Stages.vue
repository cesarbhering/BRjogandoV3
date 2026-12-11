<template>
  <!-- The stages of the event in order (Group stage → Playoffs), the open match's stage lit up.
       A carousel with arrows when they don't fit, centred on the current stage. -->
  <v-slide-group :model-value="currentIndex" class="road-stages" show-arrows center-active :aria-label="$t('road.stages')">
    <v-slide-group-item v-for="(stage, index) in stages" :key="stage.id" :value="index">
      <div class="road-stage" :class="[`is-${stage.state}`, { last: index === stages.length - 1 }]">
        <span class="road-stage-dot" aria-hidden="true">
          <v-icon v-if="stage.state === 'done'" size="12">mdi-check</v-icon>
        </span>
        <span class="road-stage-name">{{ r.translate(stage.name) }}</span>
        <ModalsRoadTeam v-if="stage.winner" :team="stage.winner" :size="14" hide-flag class="road-stage-winner" />
      </div>
    </v-slide-group-item>
  </v-slide-group>
</template>

<script setup>
const props = defineProps({
  stages: { type: Array, required: true },
  r: { type: Object, required: true },
});
const currentIndex = computed(() => props.stages.findIndex((stage) => stage.state === "current"));
</script>

<style lang="scss" scoped>
.road-stages {
  margin: 0 0 10px;

  /* Vertical room for the current dot's glow, which the carousel would otherwise clip. */
  :deep(.v-slide-group__content) {
    padding: 6px 4px;
  }

  :deep(.v-slide-group__prev),
  :deep(.v-slide-group__next) {
    min-width: 28px;
    color: var(--a-text);
  }
}

.road-stage {
  display: flex;
  gap: 7px;
  align-items: center;
  padding-right: 14px;
  color: var(--a-muted);
  font-size: 12px;
  white-space: nowrap;

  /* The line to the next stage. */
  &:not(.last)::after {
    width: 40px;
    height: 1px;
    margin-left: 8px;
    background: var(--a-line);
    content: "";
  }

  &.is-current {
    color: var(--a-text);
    font-weight: 700;
  }
}

.road-stage-dot {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--a-line);
  border-radius: 50%;

  .is-done & {
    border-color: transparent;
    background: var(--a-tile-hover);
    color: var(--a-text);
  }

  .is-current & {
    border-color: var(--a-blue);
    background: var(--a-blue);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--a-blue) 25%, transparent);
  }
}

.road-stage-winner {
  font-size: 11px;
}
</style>
