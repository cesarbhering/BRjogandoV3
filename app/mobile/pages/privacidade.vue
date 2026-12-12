<template>
  <div>
    <button type="button" class="back" @click="$router.back()"><v-icon size="24" aria-hidden="true">mdi-chevron-left</v-icon>{{ $t("app.settings") }}</button>
    <Privacy />
  </div>
</template>

<script setup>
import Privacy from "~/pages/institutional/privacy.vue";
</script>

<style scoped>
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
</style>
