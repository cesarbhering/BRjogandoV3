<template>
  <!-- Follow toggle for one side of a match. The visible text changes ("Follow" / "Following"), so the spoken
       label starts with it and adds the name; aria-pressed would then say the same thing twice. -->
  <button
    v-if="follow"
    type="button"
    class="follow"
    :class="{ 'is-on': on }"
    :aria-label="$t(on ? 'follows.unfollowLabel' : 'follows.followLabel', { name: follow.name })"
    :title="$t(on ? 'follows.unfollowLabel' : 'follows.followLabel', { name: follow.name })"
    @click="toggleWithToast(follow)"
  >
    <v-icon size="14" aria-hidden="true">{{ on ? "mdi-check" : "mdi-plus" }}</v-icon>{{ $t(on ? "follows.following" : "follows.follow") }}
  </button>
</template>

<script setup>
const props = defineProps({
  match: { type: Object, required: true },
  index: { type: Number, required: true }, // which of match.opponents
});
const { isFollowing, toggleWithToast } = useFollows();
// Nothing to follow while the side isn't decided (TBD).
const follow = computed(() => toFollow(props.match.opponents?.[props.index], props.match));
const on = computed(() => isFollowing(follow.value));
</script>

<style lang="scss" scoped>
/* Takes the text colour of where it is (the modal's scoreboard, the match page's dark board). */
.follow {
  position: relative;
  display: inline-flex;
  gap: 4px;
  align-items: center;
  height: 26px;
  padding: 0 10px 0 7px;
  border: 1px solid color-mix(in srgb, currentcolor 35%, transparent);
  border-radius: 999px;
  background: none;
  color: inherit;
  font-family: var(--brj-font);
  font-size: 12px;
  font-weight: var(--brj-weight-bold);
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;

  /* The tap area is 44px tall; the pill stays small. */
  &::after {
    position: absolute;
    inset: -10px -4px;
    content: "";
  }

  &:hover {
    background: color-mix(in srgb, currentcolor 10%, transparent);
  }

  &:focus-visible {
    outline: 2px solid var(--a-blue, var(--brj-flag-yellow));
    outline-offset: 2px;
  }

  &.is-on {
    border-color: var(--brj-flag-yellow);
    background: var(--brj-flag-yellow);
    color: var(--brj-black-piano);
  }
}
</style>
