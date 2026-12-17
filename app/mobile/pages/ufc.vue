<template>
  <div class="ufc-tab">
    <button type="button" class="back" @click="$router.back()"><v-icon size="24" aria-hidden="true">mdi-chevron-left</v-icon>{{ $t("app.settings") }}</button>
    <UfcEvents />
  </div>
</template>

<script setup>
// The site's /ufc, reached from Settings (MOBILE.md).
import UfcEvents from "~/pages/ufc/index.vue";
</script>

<style lang="scss" scoped>
.back {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  margin-left: -8px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 700;
}

/* The shell already pads the screen. */
.ufc-tab :deep(.ufc-page) {
  padding: 0 !important;
}

[data-theme="dark"] .ufc-tab {
  color: #eef2ff;
}
</style>
