<template>
  <Empty icon="mdi-wifi-off" :title="$t('app.failed')" :hint="$t('app.failedHint')">
    <button type="button" class="retry" :disabled="busy" @click="retry">{{ $t("app.retry") }}</button>
  </Empty>
</template>

<script setup>
import { useGamesStore } from "~/stores/games";
import Empty from "./Empty.vue";

const gamesStore = useGamesStore();
const busy = ref(false);
async function retry() {
  busy.value = true;
  await gamesStore.fetchAll();
  busy.value = false;
}
</script>

<style scoped>
.retry {
  min-height: 44px;
  margin-top: 8px;
  padding: 0 24px;
  border: 0;
  border-radius: 999px;
  background: var(--brj-flag-blue);
  color: var(--brj-white);
  font: inherit;
  font-weight: 700;
}

.retry:disabled {
  opacity: 0.6;
}
</style>
