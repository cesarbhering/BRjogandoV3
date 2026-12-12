<template>
  <div class="empty">
    <v-icon size="40" aria-hidden="true">{{ icon }}</v-icon>
    <p class="empty-title">{{ title }}</p>
    <p v-if="hint" class="empty-hint">{{ hint }}</p>
    <slot />
  </div>
</template>

<script setup>
defineProps({ icon: { type: String, required: true }, title: { type: String, required: true }, hint: { type: String, default: "" } });
</script>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  padding: 56px 24px;
  color: var(--brj-smoke);
  text-align: center;
}

.empty p {
  margin: 0;
}

.empty-title {
  color: var(--brj-alt-blue);
  font-size: 17px;
  font-weight: 700;
}

.empty-hint {
  font-size: 14px;
}

[data-theme="dark"] .empty {
  color: #9aa3bd;
}

[data-theme="dark"] .empty-title {
  color: #eef2ff;
}
</style>
