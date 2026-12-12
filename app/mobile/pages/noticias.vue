<template>
  <div>
    <h1 class="app-title">{{ $t("app.news") }}</h1>
    <div v-if="pending && !articles.length" class="app-loading"><v-progress-circular indeterminate size="32" width="3" /></div>
    <Empty v-else-if="!articles.length" icon="mdi-wifi-off" :title="$t('app.failedHint')">
      <button type="button" class="app-retry" @click="refresh()">{{ $t("app.retry") }}</button>
    </Empty>
    <div v-else class="app-stack">
      <HomeNewsCard v-for="article in articles" :key="article.id" :article="article" />
    </div>
  </div>
</template>

<script setup>
import Empty from "../components/Empty.vue";

const { data, pending, refresh } = useFetch("/api/news", { query: { wait: 1 }, key: "app-news", lazy: true });
const articles = computed(() => data.value?.articles || []);
</script>
