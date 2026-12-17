<!-- A Font Awesome icon as inline SVG (utils/faIcons.js), in the box the font gave it: 1.25em wide, 1em tall,
     an eighth of it below the baseline. Colour and size follow the text's. Always decorative: the link or
     button around it carries the label. -->
<template>
  <svg class="fa-icon" :viewBox="icon.viewBox" aria-hidden="true" focusable="false"><path :d="icon.d" /></svg>
</template>

<script setup>
import { FA_ICONS } from "~/utils/faIcons";

const props = defineProps({ name: { type: String, required: true } });
const icon = computed(() => FA_ICONS[props.name] || FA_ICONS.play);
</script>

<style lang="scss">
/* Not scoped, and :where() weighs nothing: a parent's own width or size wins. */
:where(.fa-icon) {
  display: inline-block;
  flex-shrink: 0;
  overflow: visible;
  width: 1.25em;
  height: 1em;
  fill: currentColor;
  vertical-align: -0.125em;
}
</style>
