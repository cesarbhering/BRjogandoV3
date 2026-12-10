<template>
  <v-dialog :model-value="!!current" :fullscreen="mobile" @update:model-value="(open) => !open && close()">
    <ModalsMatchModal
      v-if="current"
      :key="current.match.id"
      :match-info="current.match"
      :match-occurrence="current.occurrence"
      @close-modal="close"
    />
  </v-dialog>
</template>

<script setup>
import { useDisplay } from "vuetify";
import { useGamesStore } from "~/store/games";

const { mobile } = useDisplay();
const { openMatchId, current, findMatch, close } = useMatchModal();
const gamesStore = useGamesStore();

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
