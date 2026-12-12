<template>
  <div>
    <h1 class="app-title">{{ $t("app.saved") }}</h1>
    <div v-if="loading" class="app-loading"><v-progress-circular indeterminate size="32" width="3" /></div>
    <LoadFailed v-else-if="failed" />
    <Empty v-else-if="!savedLive.length && !savedUpcoming.length" icon="mdi-bookmark-outline" :title="$t('app.savedEmpty')" :hint="$t('app.savedHint')" />
    <div v-else class="app-stack">
      <HomeLiveList v-if="savedLive.length" :matches="savedLive" />
      <HomeUpcomingAgenda v-if="savedUpcoming.length" :matches="savedUpcoming" />
    </div>
  </div>
</template>

<script setup>
import { useMatchLists } from "../useMatchLists";
import Empty from "../components/Empty.vue";
import LoadFailed from "../components/LoadFailed.vue";

const { loading, failed, live, upcoming } = useMatchLists();
const { isBookmarked } = useBookmarks();
const savedLive = computed(() => live.value.filter((m) => isBookmarked(m.id)));
const savedUpcoming = computed(() => upcoming.value.filter((m) => isBookmarked(m.id)));
</script>
