<template>
  <!-- A team's name, linked to its page (/times/<slug>). Plain text when there is no page to go to: a player
       (one-on-one games), a side not decided yet, or the phone app, which has no team pages yet. -->
  <NuxtLinkLocale v-if="slug && !isApp" :to="`/times/${slug}`" class="team-link" :target="inChatWindow ? '_blank' : undefined"><slot /></NuxtLinkLocale>
  <span v-else><slot /></span>
</template>

<script setup>
defineProps({ slug: { type: String, default: null } });
// The detached chat is a small window of its own: a page opens beside it, not in it.
const route = useRoute();
const inChatWindow = computed(() => /^(\/en)?\/chat\/?$/.test(route.path));
</script>

<style scoped>
/* Looks like the text around it; the underline says it's a link. */
.team-link {
  color: inherit;
  text-decoration: none;
}

.team-link:hover,
.team-link:focus-visible {
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 3px;
}

.team-link:focus-visible {
  outline: 2px solid var(--brj-flag-yellow);
  outline-offset: 2px;
}
</style>
