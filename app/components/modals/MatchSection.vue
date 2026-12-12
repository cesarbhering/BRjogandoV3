<template>
  <!-- One section of the match modal: a title that folds and unfolds its content with Vuetify's expand
       transition. Not <details>: it can't be animated in every browser (on iPhones it just jumped).
       Folded content stays mounted, so nothing is fetched again. -->
  <section class="match-section">
    <h3 class="section-head">
      <button type="button" class="section-toggle" :aria-expanded="open" :aria-controls="id" @click="toggle">
        <slot name="title">{{ title }}</slot>
        <!-- Points down to unfold and up to fold: never sideways, which reads as "go elsewhere". -->
        <v-icon class="toggle-chevron" :class="{ 'is-open': open }" size="18" aria-hidden="true">mdi-chevron-down</v-icon>
      </button>
    </h3>
    <v-expand-transition>
      <div v-show="open" :id="id">
        <!-- The space under the title is inside, so it grows and shrinks with the content. -->
        <div class="section-content"><slot /></div>
      </div>
    </v-expand-transition>
  </section>
</template>

<script setup>
const props = defineProps({
  title: { type: String, default: "" },
  startOpen: { type: Boolean, default: true },
});
const emit = defineEmits(["open"]);

const id = useId();
const open = ref(props.startOpen);
function toggle() {
  open.value = !open.value;
  if (open.value) emit("open");
}
</script>

<style lang="scss" scoped>
.section-head {
  margin: 0;
  font: inherit;
}

.section-toggle {
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font-family: var(--a-display);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.14em;
  line-height: 1.5;
  text-align: left;
  text-transform: uppercase;
  cursor: pointer;
  user-select: none;

  /* Rule between the label and the chevron. */
  &::after {
    flex: 1;
    order: 1;
    height: 1px;
    background: var(--a-line);
    content: "";
  }

  &:hover .toggle-chevron {
    color: var(--a-text);
  }

  &:focus-visible {
    outline: 2px solid var(--a-blue);
    outline-offset: 4px;
  }
}

.toggle-chevron {
  order: 2;
  color: var(--a-muted);
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);

  &.is-open {
    transform: rotate(180deg);
  }
}

.section-content {
  padding-top: 12px;
}
</style>
