<template>
  <!-- "Relevant links": the admin's links for this match or its league (/admin), the league's
       official site (PandaScore), and Liquipedia pages for the league and both teams. -->
  <section class="links-section" :class="{ mobile }">
    <h3 class="section-title">{{ $t("match.relevantLinks") }}</h3>
    <ul class="links-list">
      <li v-for="link in links" :key="link.key" class="link-item">
        <img v-if="link.image" :src="link.image" alt="" class="link-icon" />
        <v-icon v-else class="link-icon" size="20" aria-hidden="true">{{ link.icon }}</v-icon>
        <a :href="link.url" target="_blank" rel="noopener" class="link-text">
          {{ link.label }}
          <v-icon class="external-link-icon" size="x-small" aria-hidden="true">mdi-open-in-new</v-icon>
        </a>
      </li>
    </ul>
    <p class="links-credit">{{ $t("match.liquipediaHint") }}</p>
  </section>
</template>

<script setup>
const props = defineProps({
  matchInfo: { type: Object, required: true },
  mobile: { type: Boolean, default: false },
});

const { t } = useI18n();

// PandaScore videogame.slug -> Liquipedia wiki.
const LIQUIPEDIA_WIKIS = {
  "cs-go": "counterstrike",
  valorant: "valorant",
  "league-of-legends": "leagueoflegends",
  "lol-wild-rift": "wildrift",
  "dota-2": "dota2",
  "r6-siege": "rainbowsix",
  rl: "rocketleague",
  ow: "overwatch",
  kog: "honorofkings",
  aov: "arenaofvalor", // our slug (server/live/game.js)
  "starcraft-2": "starcraft2",
  "starcraft-brood-war": "starcraft",
  pubg: "pubg",
  mlbb: "mobilelegends",
  "cod-mw": "callofduty",
  fifa: "easportsfc",
  "street-fighter-6": "fighters",
  "tekken-8": "fighters",
};

// Liquipedia's search with go=Go jumps straight to the page whose title matches (most team and
// league names do) and only shows search results otherwise. The visitor's browser opens it;
// nothing is fetched from Liquipedia by us (their terms forbid automated access to pages).
function liquipediaUrl(term) {
  const wiki = LIQUIPEDIA_WIKIS[props.matchInfo.videogame?.slug] || "commons";
  return `https://liquipedia.net/${wiki}/Special:Search?search=${encodeURIComponent(term)}&go=Go`;
}

// The admin's links, loaded when the modal opens.
const customLinks = ref([]);
onMounted(async () => {
  try {
    const league = props.matchInfo.league?.id;
    const { links } = await $fetch(`/api/matches/${props.matchInfo.id}/links`, { query: league ? { league } : {} });
    customLinks.value = links;
  } catch (error) {
    console.error("Could not load the match's links", error);
  }
});

const links = computed(() => {
  const list = customLinks.value.map((link) => ({ key: `custom-${link.id}`, url: link.url, label: link.label, icon: "mdi-link-variant" }));

  // Where the match's data is from, when not PandaScore: start.gg asks for the credit, and has the whole bracket.
  const { source } = props.matchInfo;
  if (source) list.push({ key: "source", url: source.url, label: t("match.bracketOn", { name: source.name }), icon: "mdi-tournament" });

  const league = props.matchInfo.league;
  if (league?.url) {
    list.push({ key: "official", url: league.url, label: t("match.officialSite", { name: league.name }), icon: "mdi-web" });
  }

  const liquipedia = (key, name) =>
    name && list.push({ key, url: liquipediaUrl(name), label: t("match.onLiquipedia", { name }), image: "/liquipedia.svg" });
  liquipedia("lp-league", league?.name || props.matchInfo.serie?.name);
  for (const [index, entry] of (props.matchInfo.opponents || []).entries()) liquipedia(`lp-team-${index}`, entry.opponent?.name);

  return list;
});
</script>

<style lang="scss" scoped>
.links-section {
  margin-bottom: 20px;
}

.links-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.link-item {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 8px 0;

  &:not(:last-child) {
    border-bottom: 1px solid var(--brj-cold-gray);
  }
}

.link-icon {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  color: var(--brj-smoke);
}

.link-text {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  min-width: 0;
  color: var(--brj-flag-blue);
  font-family: var(--brj-font);
  font-size: var(--brj-text-small);
  text-decoration: none;
  overflow-wrap: anywhere;

  &:hover {
    text-decoration: underline;
  }

  .external-link-icon {
    opacity: 0.7;
  }
}

.links-credit {
  margin: 6px 0 0;
  color: var(--brj-fog);
  font-family: var(--brj-font);
  font-size: 11px;
}

[data-theme="dark"] {
  .link-item:not(:last-child) {
    border-color: #2f2f2f;
  }

  .link-text {
    color: #90caf9;
  }
}
</style>
