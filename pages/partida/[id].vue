<!-- Short link to a match: /partida/<id> opens the home page with that match's modal. -->
<script setup>
const route = useRoute();
await navigateTo({ path: "/", query: { match: route.params.id } }, { redirectCode: 301, replace: true });
</script>

<template>
  <div />
</template>
