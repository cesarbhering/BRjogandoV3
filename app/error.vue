<template>
  <NuxtLayout>
    <v-container class="py-10 error-page">
      <h1>{{ notFound ? $t("errorPage.notFoundTitle") : $t("errorPage.title") }}</h1>
      <p>{{ notFound ? $t("errorPage.notFoundText") : $t("errorPage.text") }}</p>
      <a :href="home" @click.prevent="clearError({ redirect: home })">{{ $t("errorPage.home") }}</a>
    </v-container>
  </NuxtLayout>
</template>

<script setup>
// Replaces Nuxt's default error page ("Page not found | Nuxt"): the site's own header and footer,
// a title of ours, and the way back home. The status code stays the real one (404, 500…).
const props = defineProps({ error: { type: Object, default: null } });
const { t } = useI18n();
const home = useLocalePath()("/");
const notFound = computed(() => props.error?.statusCode === 404);

useSeoMeta({
  // app.vue (and its title template) is not rendered on the error page, so the full title is here.
  title: () => `${notFound.value ? t("errorPage.notFoundTitle") : t("errorPage.title")} · BRjogando`,
  robots: "noindex",
});
</script>

<style scoped>
.error-page a {
  color: inherit;
  font-weight: 600;
}
</style>
