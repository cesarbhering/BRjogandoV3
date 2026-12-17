<!-- UFC with Brazilians: /ufc or /en/ufc. Every coming event with a Brazilian on the card, whenever it is (the home
     page's strip is only for fight week), then the latest results. Each is a link to /ufc/<key>; a plain click opens
     the modal. Data: /api/ufc (server/ufc/ufc.js). -->
<template>
  <v-container class="ufc-page py-8">
    <nav v-if="!isApp" class="crumbs" :aria-label="$t('matchPage.breadcrumb')">
      <NuxtLinkLocale to="/">{{ $t("nav.home") }}</NuxtLinkLocale>
    </nav>
    <h1>{{ $t("ufc.list.heading") }}</h1>
    <p class="lede">{{ $t("ufc.list.lede") }}</p>

    <p v-if="!sections.length" class="lede">{{ $t("ufc.list.none") }}</p>
    <section v-for="section in sections" :key="section.key">
      <h2>{{ section.title }}</h2>
      <ul class="events">
        <li v-for="event in section.events" :key="event.key">
          <a class="event" :href="ufcPath(event.key)" @click="openFromLink($event, event.key)">
            <span class="head">
              <span>{{ day(event) }}<template v-if="event.mainAt"> · {{ $t("ufc.times.main") }} {{ time(event.mainAt) }}</template></span>
              <span v-if="event.state === 'live'" class="live">{{ $t("ufc.state.live") }}</span>
            </span>
            <span class="text">
              <strong class="title">{{ title(event) }}</strong>
              <span v-if="place(event)" class="place"><v-icon size="14" aria-hidden="true">mdi-map-marker-outline</v-icon>{{ place(event) }}</span>
              <span v-for="bout in event.brazilian" :key="bout.id" class="bout">
                <UfcFighter :side="bout.sides[0]" :lost="bout.winner === 1" />
                <span aria-hidden="true">×</span>
                <UfcFighter :side="bout.sides[1]" :lost="bout.winner === 0" />
                <span v-if="result(bout) || bout.title" class="note">{{ result(bout) || label(event, bout) }}</span>
              </span>
            </span>
          </a>
        </li>
      </ul>
    </section>

    <p class="credit">
      {{ $t("ufc.cardFrom") }}
      <a href="https://en.wikipedia.org/wiki/List_of_UFC_events" target="_blank" rel="noopener">Wikipedia</a>
      (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener license">CC BY-SA 4.0</a>).
      {{ $t("ufc.timesFrom") }} <a href="https://www.ufcalendar.com" target="_blank" rel="noopener">UFCalendar</a>.
    </p>
  </v-container>
</template>

<script setup>
const { t } = useI18n();
const { ufcPath, openFromLink } = useUfcModal();
const { day, time, title, place, result, label } = useUfcText();

const answer = useUfc();
await answer;
const sections = computed(() =>
  [
    { key: "upcoming", title: t("ufc.list.upcoming"), events: answer.data.value.upcoming },
    { key: "recent", title: t("ufc.list.recent"), events: answer.data.value.recent },
  ].filter((section) => section.events.length)
);

useSimplePageSeo({ title: () => t("ufc.list.title"), description: () => t("ufc.list.description") });
</script>

<style lang="scss" scoped>
.ufc-page {
  max-width: 1180px;
  font-family: var(--brj-font);
  color: var(--brj-black-piano);
}

.crumbs {
  margin-bottom: 12px;
  font-size: var(--brj-text-small);

  a {
    color: var(--brj-smoke);
  }
}

h1 {
  margin: 0;
  font-size: var(--brj-text-h1);
  line-height: 1.2;
}

h2 {
  margin: 24px 0 12px;
  font-size: var(--brj-text-h2);
}

.lede {
  margin: 8px 0 0;
  color: var(--brj-smoke);
}

.events {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.event {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  box-shadow: 0 6px 18px rgb(4 12 45 / 10%);
  color: inherit;
  text-decoration: none;

  &:hover,
  &:focus-visible {
    box-shadow: 0 10px 24px rgb(4 12 45 / 20%);
  }
}

.head {
  display: flex;
  gap: 8px;
  justify-content: space-between;
  padding: 8px 14px;
  background: linear-gradient(100deg, #00642a, var(--brj-alt-blue) 65%);
  color: var(--brj-white);
  font-size: 12px;
  font-weight: var(--brj-weight-bold);
}

.live {
  padding: 0 10px;
  border-radius: var(--brj-radius-pill);
  background: #d4001a;
}

.text {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px 14px;
}

.title {
  font-size: 17px;
  line-height: 1.25;
}

.place {
  display: flex;
  gap: 4px;
  align-items: center;
  color: var(--brj-smoke);
  font-size: 12px;
}

.bout {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 7px;
  align-items: center;
  font-size: 13px;
}

.note,
.credit {
  color: var(--brj-smoke);
  font-size: 11px;
}

.credit {
  margin: 24px 0 0;

  a {
    color: inherit;
  }
}

[data-theme="dark"] {
  .ufc-page {
    color: var(--brj-white);
  }

  .event {
    background: #151b2e;
  }

  .lede,
  .place,
  .note,
  .credit,
  .crumbs a {
    color: #b0b0b0;
  }
}
</style>
