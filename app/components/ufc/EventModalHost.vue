<template>
  <!-- A UFC event in a modal (useUfcModal, ?ufc=<key>), as the match modal: full screen and from the bottom on phones.
       "shown" keeps the event on screen while the dialog closes, so it animates instead of blinking out. -->
  <v-dialog
    :model-value="!!openKey"
    :fullscreen="mobile"
    :transition="mobile ? 'dialog-bottom-transition' : undefined"
    :max-width="mobile ? undefined : 1240"
    :close-on-back="!isApp"
    @update:model-value="(open) => !open && close()"
    @after-leave="left"
  >
    <UfcEventDetails v-if="shown" :key="shown.key" :event="shown" @close="close" />
    <div v-else-if="openKey" class="loading">
      <v-progress-circular indeterminate color="white" />
    </div>
  </v-dialog>
</template>

<script setup>
import { useDisplay } from "vuetify";

const { mobile } = useDisplay();
const { openKey, bout, close } = useUfcModal();
const demo = useUfcDemo();
const shown = shallowRef(null);

// The event with its whole card (the home page has only the Brazilians' bouts), and again every minute while it's on.
async function load(key) {
  const found = await $fetch(`/api/ufc/${encodeURIComponent(key)}`, { query: demo() }).catch(() => null);
  if (openKey.value !== key) return;
  if (found) shown.value = found;
  else if (!shown.value) close(); // a failed refresh keeps what's on screen
}

function left() {
  shown.value = null;
  bout.value = null;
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
      timer = setInterval(() => shown.value && shown.value.state !== "over" && !document.hidden && load(key), 60_000);
    },
    { immediate: true }
  );
});
onBeforeUnmount(() => clearInterval(timer));
</script>

<style lang="scss" scoped>
.loading {
  display: grid;
  place-items: center;
  min-height: 260px;
  border-radius: 18px;
  background: linear-gradient(100deg, #00642a, var(--brj-alt-blue), #85101d);
}
</style>
