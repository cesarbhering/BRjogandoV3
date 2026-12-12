<template>
  <!-- Saved tab, while notifications are off: what they'd do for the matches below, and one tap to turn all three on. -->
  <section v-if="denied" class="push-card" role="status">
    <p class="push-text">{{ $t("push.denied") }}</p>
  </section>
  <section v-else class="push-card">
    <v-icon size="26" aria-hidden="true">mdi-bell-ring-outline</v-icon>
    <p class="push-text">{{ $t("push.offer") }}</p>
    <button type="button" class="push-button" @click="set(PUSH_EVENTS, true)">{{ $t("push.turnOn") }}</button>
  </section>
</template>

<script setup>
import { PUSH_EVENTS, usePush } from "../push";

const { denied, set } = usePush();
</script>

<style scoped>
.push-card {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 12px;
  align-items: center;
  padding: 16px;
  border-radius: 14px;
  background: var(--brj-alt-blue);
  color: var(--brj-white);
}

.push-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.45;
}

.push-card[role="status"] .push-text {
  grid-column: 1 / -1;
}

.push-button {
  grid-column: 1 / -1;
  min-height: 44px;
  border: 0;
  border-radius: 999px;
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);
  font: inherit;
  font-size: 15px;
  font-weight: 700;
}

[data-theme="dark"] .push-card {
  background: #131b38;
}
</style>
