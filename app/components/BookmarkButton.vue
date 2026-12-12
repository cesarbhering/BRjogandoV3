<template>
  <!-- Bookmark toggle for a match. A real button with aria-pressed, named after the match, so screen
       readers say "Bookmark FURIA versus Spirit, toggle button, not pressed". Never opens the match. -->
  <button
    type="button"
    class="bookmark"
    :class="[`is-${variant}`, { 'is-on': on }]"
    :aria-pressed="on"
    :aria-label="$t(on ? 'bookmarks.remove' : 'bookmarks.add', { match: matchName })"
    :title="$t(on ? 'bookmarks.remove' : 'bookmarks.add', { match: matchName })"
    @click.stop.prevent="toggleWithToast"
  >
    <v-icon :size="variant === 'bar' ? 20 : 16" aria-hidden="true">{{ on || variant === "live" ? "mdi-bookmark" : "mdi-bookmark-outline" }}</v-icon>
  </button>
</template>

<script setup>
const props = defineProps({
  match: { type: Object, required: true },
  // "card": over artwork (upcoming cards); "live": a solid white ribbon, yellow when on (live cards
  // and rows); "plain": an icon in a list row; "bar": the modal's top bar.
  variant: { type: String, default: "plain" },
});
const { t } = useI18n();
const { isBookmarked, toggle, snapshot } = useBookmarks();
const { show } = useToast();
const on = computed(() => isBookmarked(props.match));
const matchName = computed(() => {
  const names = (props.match.opponents || []).map((o) => o?.opponent?.name).filter(Boolean);
  return names.length === 2 ? t("cards.versusLabel", { a: names[0], b: names[1] }) : props.match.name;
});

// Says what happened (the icon is small and easy to tap by accident), with an undo.
function toggleWithToast() {
  const undo = snapshot();
  toggle(props.match);
  const added = isBookmarked(props.match);
  show(t(added ? "bookmarks.added" : "bookmarks.removed", { match: matchName.value }), {
    icon: added ? "mdi-bookmark-check" : "mdi-bookmark-remove-outline",
    action: { label: t("bookmarks.undo"), run: undo },
  });
}
</script>

<style lang="scss" scoped>
.bookmark {
  flex-shrink: 0;
  padding: 0;
  border: 0;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: 1px;
  }
}

/* Cards, lists, agenda: a small ribbon hanging from the top-right corner. No background; the tap area
   (28×32) is invisible and the icon sits at its top edge, so it looks attached to the card's edge. */
.bookmark:not(.is-bar) {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  width: 28px;
  height: 32px;
  background: none;
  color: rgb(4 12 45 / 35%);
  transition: color 0.15s;

  .v-icon {
    margin-top: -3px; // the glyph's own top padding: the ribbon starts at the edge
  }

  &:hover {
    color: rgb(4 12 45 / 60%);
  }

  &.is-on {
    color: var(--brj-flag-green);
  }
}

// Over game artwork: white, with a soft shadow so it reads on light and dark art alike.
.bookmark.is-card {
  color: rgb(255 255 255 / 85%);
  filter: drop-shadow(0 1px 2px rgb(0 0 0 / 55%));

  &:hover {
    color: #fff;
  }

  &.is-on {
    color: var(--brj-flag-yellow);
  }
}

// Live cards and rows: a solid white ribbon with a shadow (it reads on the white card too), yellow
// once bookmarked, like the upcoming cards.
.bookmark.is-live {
  color: #fff;
  // A thin dark edge plus a soft shadow: a white ribbon on a white card still has a shape.
  filter: drop-shadow(0 0 0.75px rgb(4 12 45 / 75%)) drop-shadow(0 1px 2px rgb(4 12 45 / 35%));

  &:hover {
    color: var(--brj-fake-white);
  }

  &.is-on {
    color: var(--brj-flag-yellow);
  }
}

/* The modal's top bar: size and look come from the bar's own button class (arena-icon-btn). */
.bookmark.is-bar {
  color: var(--a-text, inherit);

  &.is-on {
    color: var(--brj-flag-green);
  }
}

[data-theme="dark"] .bookmark:not(.is-bar):not(.is-card):not(.is-live) {
  color: rgb(255 255 255 / 35%);

  &:hover {
    color: rgb(255 255 255 / 65%);
  }

  &.is-on {
    color: var(--brj-alt-green);
  }
}
</style>
