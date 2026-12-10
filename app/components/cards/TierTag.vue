<template>
  <!-- Marks matches from S-tier tournaments (PandaScore's tournament.tier), the biggest events. -->
  <span v-if="isS" class="tier-tag" :title="$t('cards.sTierHint')">
    <v-icon size="12" aria-hidden="true">mdi-star</v-icon>{{ $t("cards.sTier") }}
  </span>
</template>

<script setup>
const props = defineProps({
  matchInfo: { type: Object, required: true },
});

const isS = computed(() => String(props.matchInfo.tournament?.tier || "").toLowerCase() === "s");
</script>

<style lang="scss" scoped>
/* Flat, in the site's palette: the same yellow badge the rest of the site uses. */
.tier-tag {
  display: inline-flex;
  gap: 2px;
  align-items: center;
  padding: 2px 6px;
  border-radius: var(--brj-radius-sm);
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);
  font-family: var(--brj-font);
  font-size: 11px;
  font-weight: var(--brj-weight-bold);
  line-height: 1.4;
  white-space: nowrap;

  .v-icon {
    color: inherit;
  }
}
</style>
