<template>
  <!-- "Vale o título", "Quem perder está fora": what a live playoff match is worth (shared/utils/stakes.js). Nothing
       outside playoffs. A strip across a card, or a pill among other tags. -->
  <span v-if="stake" class="stake" :class="[`is-${stake}`, { pill }]">
    <v-icon :size="pill ? 12 : 14" aria-hidden="true">{{ stake === "title" ? "mdi-trophy" : stake === "out" ? "mdi-alert" : "mdi-tournament" }}</v-icon>{{ $t(`stakes.${stake}`) }}
  </span>
</template>

<script setup>
import { stakeOf } from "#shared/utils/stakes";

const props = defineProps({
  match: { type: Object, required: true },
  pill: { type: Boolean, default: false },
});
const stake = computed(() => (props.match.status === "running" ? stakeOf(props.match) : null));
</script>

<style scoped>
.stake {
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 4px 14px;
  background: var(--brj-alt-blue);
  color: var(--brj-white);
  font-family: var(--brj-font);
  font-size: 12px;
  font-weight: var(--brj-weight-bold);
  line-height: 1.4;
  white-space: nowrap;
}

/* The final is the one that shines. */
.is-title {
  color: var(--brj-flag-yellow);
}

/* The same size as the S-Tier tag (cards/TierTag.vue), which it sits beside. */
.pill {
  display: inline-flex;
  gap: 4px;
  padding: 2px 6px;
  font-size: 11px;
  border-radius: var(--brj-radius-sm);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 22%);
}

[data-theme="dark"] .stake:not(.pill) {
  background: rgb(255 255 255 / 10%);
}
</style>
