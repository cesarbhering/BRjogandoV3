<template>
  <!-- A surf event in a modal (useSurfModal, ?surfe=<key>): SurfEventDetails with a close button, like the match modal
       (MatchModalHost): full screen and from the bottom on phones. "shown" keeps the event on screen while the dialog
       closes, so it animates instead of blinking out. -->
  <v-dialog
    :model-value="!!openKey"
    :fullscreen="mobile"
    :transition="mobile ? 'dialog-bottom-transition' : undefined"
    :max-width="mobile ? undefined : isApp ? 1100 : 1240"
    scrollable
    :close-on-back="!isApp"
    @update:model-value="(open) => !open && close()"
    @after-leave="shown = null"
  >
    <div v-if="shown" class="surf-modal">
      <button type="button" class="close" :aria-label="$t('surf.close')" :title="$t('surf.close')" @click="close">
        <v-icon aria-hidden="true">mdi-close</v-icon>
      </button>
      <SurfEventDetails :event="shown" />
    </div>
    <div v-else-if="openKey" class="surf-modal loading">
      <v-progress-circular indeterminate color="white" />
    </div>
  </v-dialog>
</template>

<script setup>
import { useDisplay } from "vuetify";

const { mobile } = useDisplay();
const { openKey, close } = useSurfModal();
const shown = shallowRef(null);

// The event, fetched when the modal opens (the home page's summary has only the Brazilians' next heats), and again
// every minute while it's on. An unknown key just closes the modal.
async function load(key) {
  const found = await $fetch(`/api/surf/${encodeURIComponent(key)}`).catch(() => null);
  if (openKey.value !== key) return;
  if (found) shown.value = found;
  else if (!shown.value) close(); // a failed refresh keeps what's on screen (phones lose their connection)
}
let timer = null;
onMounted(() => {
  watch(
    openKey,
    (key) => {
      clearInterval(timer);
      if (!key) return;
      if (shown.value?.key !== key) shown.value = null;
      load(key);
      timer = setInterval(() => shown.value?.state === "live" && !document.hidden && load(key), 60_000);
    },
    { immediate: true }
  );
});
onBeforeUnmount(() => clearInterval(timer));
</script>

<style lang="scss" scoped>
.surf-modal {
  position: relative;
  overflow-y: auto;
  border-radius: var(--brj-radius-lg);
  background: var(--brj-cold-gray);

  &.loading {
    display: grid;
    place-items: center;
    min-height: 240px;
    background: linear-gradient(120deg, var(--brj-alt-blue), #0a6f96);
  }
}

.close {
  /* Sticky, as it's inside what scrolls. The negative margin gives its room back, so it lies over the hero. */
  position: sticky;
  top: 12px;
  z-index: 2;
  margin: 12px 12px -52px auto;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgb(4 12 45 / 65%); /* it also passes over the white panels */
  color: var(--brj-white);

  &:hover,
  &:focus-visible {
    background: rgb(4 12 45 / 90%);
  }
}

/* Not while loading: that's the sea's gradient. */
[data-theme="dark"] .surf-modal:not(.loading) {
  background: #0a0a0a;
}

@media (max-width: 960px) {
  .surf-modal {
    min-height: 100%;
    border-radius: 0;
  }
}
</style>
