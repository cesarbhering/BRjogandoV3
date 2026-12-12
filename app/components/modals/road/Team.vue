<template>
  <!-- A team in the road to the title: crest, short name, and a small flag when it's Brazilian. -->
  <span class="road-team" :class="{ dim }">
    <span class="road-crest" :style="{ '--size': `${size}px` }">
      <img v-if="team?.imageUrl || team?.location" :src="teamLogoThumb(team.imageUrl, team.location)" alt="" />
      <TeamInitials v-else-if="team?.name" :name="team.name" />
      <span v-else class="road-crest-empty" aria-hidden="true" />
    </span>
    <span v-if="!hideName" class="road-team-name">{{ label || team?.acronym || $t("road.tbd") }}</span>
    <img v-if="team?.brazilian && !hideFlag" src="~/assets/image/br-flag.svg" class="road-flag" :alt="$t('road.brazilian')" :title="$t('road.brazilian')" />
  </span>
</template>

<script setup>
defineProps({
  team: { type: Object, default: null },
  // Shown instead of the acronym, e.g. "Winner of Semifinal 1" for a slot not decided yet.
  label: { type: String, default: "" },
  size: { type: Number, default: 22 },
  dim: { type: Boolean, default: false },
  hideName: { type: Boolean, default: false },
  hideFlag: { type: Boolean, default: false },
});
const { teamLogoThumb } = useLogos();
</script>

<style lang="scss" scoped>
.road-team {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  min-width: 0;

  &.dim {
    opacity: 0.45;
  }
}

.road-crest {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: var(--size);
  height: var(--size);

  /* Fixed box + contain: tall or wide logos stay inside their slot whatever their proportions. */
  overflow: hidden;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
}

.road-crest-empty {
  width: 70%;
  height: 70%;
  border: 1px dashed var(--a-line, rgb(128 128 128 / 40%));
  border-radius: 50%;
}

.road-team-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.road-flag {
  flex-shrink: 0;
  width: 14px;
  height: 10px;
  border-radius: 2px;
}
</style>
