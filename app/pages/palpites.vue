<!-- Predictions: /palpites (Portuguese) or /en/palpites (English). The next matches to predict, then this
     visitor's record and every pick they made. The server renders the open matches (crawlers, first paint); the
     visitor's own picks arrive after, since only their browser has the key (usePredictions). -->
<template>
  <div class="back">
    <v-container class="predictions-page py-8">
      <nav class="crumbs" :aria-label="$t('matchPage.breadcrumb')">
        <NuxtLinkLocale to="/">{{ $t("nav.home") }}</NuxtLinkLocale>
      </nav>
      <h1>{{ $t("nav.predictions") }}</h1>
      <p class="lede">{{ $t("predictions.lede") }}</p>

      <v-expand-transition>
        <dl v-if="record.settled" class="record">
          <div>
            <dt>{{ $t("predictions.recordHits", { n: record.settled }) }}</dt>
            <dd>{{ record.hits }}</dd>
          </div>
          <div>
            <dt>{{ $t("predictions.recordRate") }}</dt>
            <dd>{{ Math.round((record.hits / record.settled) * 100) }}%</dd>
          </div>
          <div>
            <dt>{{ $t("predictions.recordStreak") }}</dt>
            <dd>{{ record.streak }}</dd>
          </div>
        </dl>
      </v-expand-transition>

      <section aria-labelledby="open-title">
        <h2 id="open-title">{{ $t("predictions.open") }}</h2>
        <p v-if="!data.open.length" class="empty">{{ $t("predictions.noOpen") }}</p>
        <ul v-else class="cards">
          <li v-for="{ match } in data.open" :key="match.id" class="card" :style="{ '--game': gameColor(match.videogame) }">
            <a class="about" :href="matchPath(match.id)" @click="openFromLink($event, match.id)">
              <strong>{{ names(match) }}</strong>
              <span>{{ formatDate(match.begin_at || match.scheduled_at) }} · {{ match.videogame.name }} · {{ match.league?.name }}</span>
            </a>
            <MatchPrediction :match="match" compact />
          </li>
        </ul>
      </section>

      <section v-if="waiting.length" aria-labelledby="waiting-title">
        <h2 id="waiting-title">{{ $t("predictions.waiting") }}</h2>
        <ul class="list">
          <li v-for="item in waiting" :key="item.match.id">
            <a class="row" :href="matchPath(item.match.id)" @click="openFromLink($event, item.match.id)">
              <span class="row-text">
                <strong>{{ names(item.match) }}</strong>
                <span>{{ $t("predictions.yourPick", { team: sideName(item) }) }}</span>
              </span>
              <span v-if="item.match.status === 'running'" class="live">{{ $t("teamsPage.live") }}</span>
              <span v-else>{{ formatDate(item.match.begin_at || item.match.scheduled_at) }}</span>
            </a>
          </li>
        </ul>
      </section>

      <section v-if="settled.length" aria-labelledby="settled-title">
        <h2 id="settled-title">{{ $t("predictions.settled") }}</h2>
        <ul class="list">
          <li v-for="item in settled" :key="item.match.id">
            <a class="row" :href="matchPath(item.match.id)" @click="openFromLink($event, item.match.id)">
              <span class="mark" :class="`is-${item.outcome}`">
                <v-icon size="18" aria-hidden="true">{{ MARKS[item.outcome] }}</v-icon>
                <span class="sr-only">{{ $t(`predictions.outcome.${item.outcome}`) }}</span>
              </span>
              <span class="row-text">
                <strong>{{ resultOf(item.match) }}</strong>
                <span>{{ $t("predictions.yourPick", { team: sideName(item) }) }}</span>
              </span>
              <span>{{ formatDate(item.match.end_at || item.match.begin_at) }}</span>
            </a>
          </li>
        </ul>
      </section>

      <footer v-if="data.mine.length" class="forget">
        <p>{{ $t("predictions.storage") }}</p>
        <button type="button" @click="confirming = true">{{ $t("predictions.delete") }}</button>
      </footer>
    </v-container>

    <v-dialog v-model="confirming" max-width="420">
      <v-card class="confirm">
        <h2>{{ $t("predictions.deleteTitle") }}</h2>
        <p>{{ $t("predictions.deleteText") }}</p>
        <div class="confirm-actions">
          <button type="button" @click="confirming = false">{{ $t("predictions.cancel") }}</button>
          <button type="button" class="danger" @click="forget">{{ $t("predictions.delete") }}</button>
        </div>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup>
import { outcomeOf, recordOf } from "#shared/utils/predictions";
import { gameColor } from "~/utils/games";
import { scoreOf } from "~/utils/schedule";

const MARKS = { hit: "mdi-check-bold", miss: "mdi-close-thick", void: "mdi-minus-thick" };

const { t } = useI18n();
const { formatDate } = useFormatDate();
const { matchPath, openFromLink } = useMatchModal();
const { states, loadAll, deleteAll } = usePredictions();
const { show } = useToast();

const { data, refresh } = await useAsyncData("predictions", loadAll, { default: () => ({ open: [], mine: [], record: {} }) });
let timer = null;
onMounted(() => {
  // Now with this browser's key. Not before the page is ready: until then a refresh gives back the server's data.
  onNuxtReady(() => refresh());
  timer = setInterval(() => !document.hidden && refresh(), 60_000);
});
onBeforeUnmount(() => clearInterval(timer));

// A pick just made on this page joins the list at once; the server's list comes with the next refresh.
const mine = computed(() => {
  const known = new Set(data.value.mine.map((item) => item.match.id));
  const added = data.value.open
    .filter(({ match }) => !known.has(match.id) && states.value[match.id]?.mine)
    .map(({ match }) => ({ match, side: states.value[match.id].mine }));
  return [...added, ...data.value.mine].map((item) => {
    const side = states.value[item.match.id]?.mine || item.side;
    return { ...item, side, outcome: outcomeOf(item.match, side) };
  });
});
// Open ones are in the cards above already.
const openIds = computed(() => new Set(data.value.open.map(({ match }) => match.id)));
const startOf = (item) => item.match.begin_at || item.match.scheduled_at || "";
const waiting = computed(() => mine.value.filter((i) => i.outcome === "pending" && !openIds.value.has(i.match.id)).sort((a, b) => startOf(a).localeCompare(startOf(b))));
const settled = computed(() => mine.value.filter((i) => i.outcome !== "pending"));
const record = computed(() => recordOf(settled.value.map((i) => i.outcome)));

const namesOf = (match) => match.opponents.map((o) => o.opponent?.name || t("match.tbd"));
const names = (match) => namesOf(match).join(" x ");
const sideName = ({ match, side }) => match.opponents.find((o) => o.opponent?.id === side)?.opponent.name || t("match.tbd");
const resultOf = (match) => {
  if (match.status === "canceled") return names(match);
  const [a, b] = namesOf(match);
  return `${a} ${scoreOf(match, 0)}–${scoreOf(match, 1)} ${b}`;
};

const confirming = ref(false);
async function forget() {
  confirming.value = false;
  try {
    await deleteAll();
    await refresh();
    show(t("predictions.deleted"), { icon: "mdi-check-circle" });
  } catch {
    show(t("predictions.errors.failed"), { icon: "mdi-alert-circle-outline" });
  }
}

useSimplePageSeo({ title: () => t("predictions.pageTitle"), description: () => t("predictions.pageDescription") });
</script>

<style lang="scss" scoped>
.back {
  min-height: 60vh;
  background: var(--brj-cold-gray);
}

.predictions-page {
  max-width: 980px;
  font-family: var(--brj-font);
  color: var(--brj-black-piano);
}

.sr-only {
  position: absolute;
  overflow: hidden;
  width: 1px;
  height: 1px;
  clip-path: inset(50%);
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
}

.lede {
  margin: 8px 0 0;
  color: var(--brj-smoke);
}

.record {
  display: flex;
  margin: 24px 0 0;
  border-radius: var(--brj-radius-lg);
  background: var(--brj-alt-blue);
  color: var(--brj-white);

  div {
    display: flex;
    flex: 1;
    flex-direction: column-reverse;
    justify-content: flex-end;
    padding: 16px 20px;
  }

  div + div {
    border-left: 1px solid rgb(255 255 255 / 15%);
  }

  dt {
    font-size: var(--brj-text-small);
    line-height: 1.3;
    opacity: 0.8;
  }

  dd {
    margin: 0;
    color: var(--brj-flag-yellow);
    font-size: 32px;
    font-weight: var(--brj-weight-black);
    line-height: 1.25;
  }
}

section > h2 {
  margin: 32px 0 12px;
  font-size: var(--brj-text-h2);
  font-weight: var(--brj-weight-black);
}

.empty {
  padding: 16px;
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  color: var(--brj-smoke);
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.card {
  padding: 14px 16px 16px;
  border-top: 4px solid var(--game);
  border-radius: var(--brj-radius-lg);
  background: var(--brj-white);
}

.about {
  display: flex;
  flex-direction: column;
  margin-bottom: 12px;
  color: inherit;
  text-decoration: none;

  span {
    color: var(--brj-smoke);
    font-size: var(--brj-text-small);
  }

  &:hover strong {
    text-decoration: underline;
  }
}

.list {
  overflow: hidden;
  margin: 0;
  padding: 0;
  border-radius: var(--brj-radius-lg);
  background: var(--brj-white);
  list-style: none;

  li + li {
    border-top: 1px solid var(--brj-cold-gray);
  }
}

.row {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 12px 16px;
  color: inherit;
  font-size: var(--brj-text-small);
  text-decoration: none;

  > span:last-child {
    white-space: nowrap;
  }

  &:hover {
    background: var(--brj-fake-white);
  }

  &:focus-visible {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: -2px;
  }
}

.row-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;

  span {
    color: var(--brj-smoke);
  }
}

.live {
  color: #c40000;
  font-weight: var(--brj-weight-bold);
}

.mark {
  position: relative;
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--brj-smoke);
  color: var(--brj-white);

  &.is-hit {
    background: #007a2e;
  }

  &.is-miss {
    background: #c40000;
  }
}

.forget {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  align-items: center;
  justify-content: space-between;
  margin-top: 32px;
  color: var(--brj-smoke);
  font-size: var(--brj-text-small);

  p {
    flex: 1 1 320px;
    margin: 0;
  }

  button {
    min-height: 44px;
    color: inherit;
    font-weight: var(--brj-weight-bold);
    text-decoration: underline;
  }
}

.confirm {
  padding: 24px;
  font-family: var(--brj-font);

  h2 {
    margin: 0 0 8px;
    font-size: var(--brj-text-subtitle);
  }
}

.confirm-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 20px;

  button {
    min-height: 44px;
    padding: 0 18px;
    border-radius: var(--brj-radius-pill);
    font-weight: var(--brj-weight-bold);
  }

  .danger {
    background: #c40000;
    color: var(--brj-white);
  }
}

[data-theme="dark"] .back {
  background: none;
}

[data-theme="dark"] .predictions-page {
  color: var(--brj-white);

  .card,
  .list,
  .empty {
    background: rgb(255 255 255 / 8%);
  }

  .list li + li {
    border-color: rgb(255 255 255 / 12%);
  }

  .row:hover {
    background: rgb(255 255 255 / 6%);
  }

  .crumbs a,
  .lede,
  .about span,
  .row-text span,
  .forget,
  .empty {
    color: var(--brj-fog);
  }

  .live {
    color: #ff8a8a;
  }
}

@media (max-width: 600px) {
  .record div {
    padding: 12px;
  }
}
</style>
