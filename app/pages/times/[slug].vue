<!-- /times/<something>, one of two things:
     - a game (/times/cs2): its Brazilian teams (components/teams/Directory.vue), where a team page's breadcrumb leads;
     - an older team address, PandaScore's slug (/times/furia-cs-go): a permanent redirect to the team's address now,
       /times/<game>/<team> (pages/times/[game]/[team].vue). -->
<template>
  <TeamsDirectory v-if="game" :game="game" />
</template>

<script setup>
import { findGameBySegment } from "#shared/utils/teams";

const route = useRoute();
const localePath = useLocalePath();
const slug = String(route.params.slug);
const game = findGameBySegment(slug);

if (game) {
  // A game without Brazilian teams lately has nothing to show: not a page.
  const { data } = await useTeamsIndex();
  if (!data.value.teams.some((team) => team.game === game.slug)) throw createError({ statusCode: 404, statusMessage: "No teams for this game", fatal: true });
} else {
  const found = await $fetch(`/api/teams/${encodeURIComponent(slug)}`).catch(() => null);
  if (!found?.team?.path) throw createError({ statusCode: 404, statusMessage: "Team not found", fatal: true });
  await navigateTo(localePath(found.team.path), { redirectCode: 301, replace: true });
}
</script>
