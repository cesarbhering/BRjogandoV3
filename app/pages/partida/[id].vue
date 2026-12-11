<!-- Short link to a match: /partida/<id> opens the home page with that match's modal. A ?lang= the
     sharer's link carries (useMatchDetails.share) is kept: it sets the language of the share tags. -->
<script setup>
const route = useRoute();
const lang = ["en", "pt-BR"].includes(route.query.lang) ? route.query.lang : undefined;
await navigateTo({ path: "/", query: { match: route.params.id, lang } }, { redirectCode: 301, replace: true });
</script>

<template>
  <div />
</template>
