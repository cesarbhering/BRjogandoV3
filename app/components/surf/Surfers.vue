<template>
  <!-- The surfers of a heat with their nations' flags: "🇧🇷 Filipe Toledo × 🇺🇸 Ian Gentil" (owner, 2026-12-15).
       A place in the draw nobody has yet reads "to be decided". -->
  <span class="surfers">
    <template v-for="(surfer, i) in list" :key="i">
      <span v-if="i" class="versus" aria-hidden="true">×</span>
      <span class="surfer" :class="{ brazilian: isBrazilian(surfer) && highlight }">
        <img v-if="surfFlag(surfer.country)" class="flag" :src="surfFlag(surfer.country)" :alt="surfCountryName(surfer.country, locale)" :title="surfCountryName(surfer.country, locale)" width="18" height="12" />
        <span class="name">{{ surfer.placeholder ? $t("surf.tbd") : surfer.name }}</span>
        <strong v-if="scores && surfer.score != null" class="score">{{ surfer.score.toFixed(2) }}</strong>
      </span>
    </template>
  </span>
</template>

<script setup>
import { isBrazilian, surfCountryName, surfFlag } from "#shared/utils/surf";

const { locale } = useI18n();

defineProps({
  list: { type: Array, required: true }, // [{ name, country, score, placeholder }]
  scores: { type: Boolean, default: false },
  highlight: { type: Boolean, default: false }, // Brazilians in heavier type
});
</script>

<style scoped>
.surfers {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 2px 6px;
  align-items: center;
  min-width: 0;
}

.surfer {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  min-width: 0;
}

.name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.brazilian .name {
  font-weight: var(--brj-weight-bold);
}

.flag {
  flex-shrink: 0;
  width: 18px;
  height: 12px;
  border-radius: 2px;
  object-fit: cover;
  box-shadow: 0 0 0 1px rgb(0 0 0 / 8%);
}

.versus {
  opacity: 0.6;
}

.score {
  font-variant-numeric: tabular-nums;
}
</style>
