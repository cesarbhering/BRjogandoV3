<template>
  <!-- "shown" keeps the last match on screen while the dialog shrinks away, so closing animates
       instead of blinking out (current is already null by then). -->
  <v-dialog
    :model-value="!!current"
    :fullscreen="mobile"
    :transition="mobile ? 'dialog-bottom-transition' : undefined"
    :max-width="mobile ? undefined : 1240"
    :close-on-back="!isApp"
    @update:model-value="(open) => !open && close()"
    @after-leave="shown = current"
  >
    <ModalsMatchModal v-if="shown" :key="shown.match.id" :match-info="shown.match" @close="close" />
  </v-dialog>
</template>

<script setup>
import { useDisplay } from "vuetify";
import { useGamesStore } from "~/stores/games";

const { mobile } = useDisplay();
const { openMatchId, current, findMatch, close } = useMatchModal();
const gamesStore = useGamesStore();

// The match on screen: follows current, but stays set while the closing animation runs.
const shown = shallowRef(current.value);
watch(current, (value) => {
  if (value) shown.value = value;
});

// A link can point at a match none of the lists has (or before they load): fetch it by id.
// An id PandaScore does not know just drops ?match from the URL.
onMounted(() => {
  watch(
    openMatchId,
    async (id) => {
      if (id == null || findMatch(id)) return;
      const match = await gamesStore.fetchMatch(id);
      if (!match && openMatchId.value === id) close();
    },
    { immediate: true }
  );
});
</script>
