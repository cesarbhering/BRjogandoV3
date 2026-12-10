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

const { mobile } = useDisplay();
const { current, close } = useMatchModal();
</script>
