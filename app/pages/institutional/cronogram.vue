<template>
  <v-container class="py-10">
    <h1>{{ $t('pages.cronogram') }}</h1>
    <p>{{ $t('pages.comingSoon') }}</p>
  </v-container>
</template>

<script setup>
const { t } = useI18n();
// Still a placeholder: kept out of search results until it has content.
useSimplePageSeo({ title: () => t("pages.cronogram"), noindex: true });
</script>
