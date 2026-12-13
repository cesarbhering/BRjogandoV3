<template>
  <!-- Who the match's data is from, when not PandaScore: start.gg's terms ask for it wherever its data shows. -->
  <p v-if="match.source" class="match-source">
    {{ $t("match.dataFrom") }} <a :href="match.source.url" target="_blank" rel="noopener">{{ match.source.name }}</a>
  </p>
</template>

<script setup>
defineProps({ match: { type: Object, required: true } });
</script>

<style scoped>
.match-source {
  margin: 0;
  font-size: 12px;
  opacity: 0.75;
}

.match-source a {
  color: inherit;
}
</style>
