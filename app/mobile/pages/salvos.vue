<template>
  <div>
    <h1 class="app-title">{{ $t("app.saved") }}</h1>
    <v-expand-transition>
      <div v-if="supported && !anyOn"><PushCard class="saved-push" /></div>
    </v-expand-transition>
    <!-- Followed teams: their matches below are there without being saved one by one. -->
    <v-expand-transition>
      <div v-if="followCount"><HomeFollowedTeams class="saved-teams" /></div>
    </v-expand-transition>
    <div v-if="loading" class="app-loading"><v-progress-circular indeterminate size="32" width="3" /></div>
    <LoadFailed v-else-if="failed" />
    <Empty v-else-if="!savedLive.length && !savedUpcoming.length" icon="mdi-bookmark-outline" :title="$t(followCount ? 'app.savedNoMatches' : 'app.savedEmpty')" :hint="followCount ? '' : $t('app.savedHint')" />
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
import PushCard from "../components/PushCard.vue";
import { usePush } from "../push";

const { loading, failed, live, upcoming } = useMatchLists();
const { isBookmarked } = useBookmarks();
const { count: followCount } = useFollows();
const { supported, anyOn } = usePush();
const savedLive = computed(() => live.value.filter(isBookmarked));
const savedUpcoming = computed(() => upcoming.value.filter(isBookmarked));
</script>

<style scoped>
.saved-push {
  margin-bottom: 24px;
}

.saved-teams {
  padding-bottom: 24px;
}
</style>
