<template>
  <v-app>
    <NuxtLayout>
      <NuxtPage/>
    </NuxtLayout>
  </v-app>
</template>

<script setup>
const { locale } = useI18n();

useHead({
  htmlAttrs: { lang: computed(() => (locale.value === "en" ? "en" : "pt-BR")) },
  // Pages give their own name ("Privacy Policy") and get the site's appended. Titles that already
  // carry it (the home page, a match's share title) are left as they are; a page without a title
  // still gets the site's name instead of Nuxt's default.
  titleTemplate: (title) => (!title ? "BRjogando" : title.includes("BRjogando") ? title : `${title} · BRjogando`),
});

// Every page's other-language address, without the query (filters, an open modal); the home page
// replaces these for a linked match (usePageSeo).
const switchLocalePath = useSwitchLocalePath();
const bare = (code) => (switchLocalePath(code) || "/").replace(/[?#].*$/, "");
useAlternateLinks(() => ({ "pt-BR": bare("pt-BR"), en: bare("en") }));
</script>
