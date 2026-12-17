<!-- Where to watch a surf event (shared/utils/surfWatch.js): on its page and in its modal, until it's over. Each link
     says what it costs and where it plays, which differs a lot. Plain links to other sites, nothing embedded. -->
<template>
  <section v-if="options.length" class="watch" :aria-labelledby="titleId">
    <h2 :id="titleId">{{ $t("surf.watch.title") }}</h2>
    <ul>
      <li v-for="option in options" :key="option.id">
        <a :href="option.url" target="_blank" rel="noopener" :class="{ primary: option.primary }">
          <FaIcon :name="streamPlatform(option.url).icon" class="logo" />
          <span class="text">
            <strong>{{ option.name }}</strong>
            <span class="note">{{ $t(`surf.watch.notes.${option.note}`) }}</span>
          </span>
        </a>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { surfWatch } from "#shared/utils/surfWatch";
import { streamPlatform } from "~/utils/streamInfo";

const props = defineProps({ event: { type: Object, required: true } });
const { locale } = useI18n();
const titleId = useId();
const options = computed(() => surfWatch(props.event, locale.value));
</script>

<style lang="scss" scoped>
.watch {
  margin-bottom: 18px;
  padding: 18px;
  border-radius: var(--brj-radius-lg);
  background: var(--brj-white);
  box-shadow: var(--brj-shadow);

  h2 {
    margin: 0 0 12px;
    font-size: var(--brj-text-h2);
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  a {
    display: flex;
    gap: 12px;
    align-items: center;
    height: 100%;
    padding: 10px 12px;
    border: 1px solid var(--brj-fog);
    border-radius: var(--brj-radius-md);
    color: inherit;
    text-decoration: none;

    &:hover {
      border-color: var(--brj-flag-blue);
    }

    &:focus-visible {
      outline: 2px solid var(--brj-flag-blue);
      outline-offset: 2px;
    }
  }

  a.primary {
    border-color: var(--brj-flag-yellow);
    background: var(--brj-flag-yellow);
    color: var(--brj-alt-blue);
  }
}

.logo {
  font-size: 20px;
}

.text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  font-size: 14px;
}

.note {
  font-size: 12px;
}

[data-theme="dark"] .watch {
  background: #151b2e;
}
</style>
