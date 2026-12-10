<template>
  <!-- Tournament facts from PandaScore's match data: tier, stage, prize pool, region, LAN or online. -->
  <ul v-if="badges.length" class="tournament-badges" :class="{ mobile }" :aria-label="$t('match.tournamentInfo')">
    <li v-for="badge in badges" :key="badge.key" :class="['badge', `is-${badge.key}`, badge.tierClass]" :title="badge.title">
      <v-icon v-if="badge.icon" size="14" aria-hidden="true">{{ badge.icon }}</v-icon>
      {{ badge.text }}
    </li>
  </ul>
</template>

<script setup>
const props = defineProps({
  matchInfo: { type: Object, required: true },
  mobile: { type: Boolean, default: false },
});

const { t, te, locale } = useI18n();

// PandaScore writes the prize pool as "<amount> <currency name>", e.g. "300,000 United States Dollar".
const CURRENCIES = {
  "united states dollar": "USD",
  euro: "EUR",
  "brazilian real": "BRL",
  "south korean won": "KRW",
  "korean won": "KRW",
  "chinese yuan": "CNY",
  "japanese yen": "JPY",
  "russian ruble": "RUB",
  "british pound": "GBP",
  "pound sterling": "GBP",
  "australian dollar": "AUD",
  "canadian dollar": "CAD",
  "polish zloty": "PLN",
  "swedish krona": "SEK",
  "turkish lira": "TRY",
  "indian rupee": "INR",
};

function formatPrize(value) {
  const match = String(value || "").match(/^([\d.,\s]+)\s+(.+)$/);
  if (!match) return value || null;
  const amount = Number(match[1].replace(/[^\d]/g, ""));
  const currency = CURRENCIES[match[2].trim().toLowerCase()];
  if (!amount) return null;
  if (!currency) return `${amount.toLocaleString(locale.value)} ${match[2]}`;
  return new Intl.NumberFormat(locale.value, { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

const badges = computed(() => {
  const tournament = props.matchInfo.tournament || {};
  const list = [];

  const tier = String(tournament.tier || "").toLowerCase();
  if (["s", "a", "b", "c", "d"].includes(tier)) {
    list.push({ key: "tier", text: t("match.tier", { tier: tier.toUpperCase() }), title: t("match.tierHint"), tierClass: `tier-${tier}` });
  }

  if (tournament.name) list.push({ key: "stage", text: tournament.name, icon: "mdi-tournament" });

  const prize = formatPrize(tournament.prizepool);
  if (prize) list.push({ key: "prize", text: prize, icon: "mdi-trophy-outline", title: t("match.prizePool") });

  if (tournament.region) {
    const key = `match.regions.${tournament.region}`;
    list.push({ key: "region", text: te(key) ? t(key) : tournament.region, icon: "mdi-earth" });
  }

  if (tournament.type === "offline") list.push({ key: "type", text: t("match.lan"), icon: "mdi-stadium-variant" });
  else if (tournament.type === "online") list.push({ key: "type", text: t("match.online"), icon: "mdi-wifi" });
  else if (tournament.type === "online/offline") list.push({ key: "type", text: t("match.hybrid"), icon: "mdi-swap-horizontal" });

  return list;
});
</script>

<style lang="scss" scoped>
.tournament-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: center;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.badge {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  padding: 2px 10px;
  border: 1px solid var(--brj-cold-gray);
  border-radius: var(--brj-radius-pill);
  background: var(--brj-white);
  color: var(--brj-smoke);
  font-family: var(--brj-font);
  font-size: var(--brj-text-caption);
  white-space: nowrap;

  .v-icon {
    color: inherit;
    opacity: 0.8;
  }
}

/* Tier: the higher, the warmer. */
.badge.is-tier {
  border-color: transparent;
  color: var(--brj-white);
  font-weight: var(--brj-weight-bold);
}

.tier-s {
  background: #b8860b;
}

.tier-a {
  background: var(--brj-flag-blue);
}

.tier-b {
  background: #2e7d32;
}

.tier-c {
  background: #6d4c41;
}

.tier-d {
  background: #757575;
}

[data-theme="dark"] .badge:not(.is-tier) {
  border-color: #2f2f2f;
  background: #1e1e1e;
  color: #e0e0e0;
}
</style>
