<template>
  <!-- Stands in for a team's logo when there is none, nor a country for a flag. An SVG, so it fills
       whatever space the logo has. Its size is in attributes, not CSS, so the place that uses it can
       always set another (two classes of equal weight depend on the order the styles load in).
       Decorative: the team's name is always beside it. -->
  <svg class="team-initials" width="100%" height="100%" viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="19" />
    <text x="20" y="20" dy="0.36em" text-anchor="middle" :font-size="initials.length > 2 ? 13 : 17">{{ initials }}</text>
  </svg>
</template>

<script setup>
const props = defineProps({ name: { type: String, default: "" } });
const initials = computed(() => teamInitials(props.name));
</script>

<style scoped>
.team-initials {
  display: block;
}

circle {
  fill: currentcolor;
  fill-opacity: 0.1;
}

text {
  fill: currentcolor;
  font-family: var(--brj-font);
  font-weight: 700;
}
</style>
