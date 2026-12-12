<template>
  <!-- Tournament facts from PandaScore's match data: tier, the league's logo (when matchInfo has the league
       and PandaScore has its logo; organisers and editions have none), stage, prize pool, region, host country
       (LAN events only) and LAN or online. PandaScore has no city: only the host's country code. -->
  <ul v-if="badges.length" class="tournament-badges" :class="{ mobile }" :aria-label="$t('match.tournamentInfo')">
    <li v-for="badge in badges" :key="badge.key" :class="['badge', `is-${badge.key}`, badge.tierClass]" :title="badge.title">
      <img v-if="badge.logo" :src="badge.logo" :alt="badge.title" class="league-logo" :class="badge.logoClass" @error="failedLogo = badge.logo" />
      <img v-else-if="badge.flag" :src="badge.flag" alt="" class="badge-flag" />
      <v-icon v-else-if="badge.icon" size="14" aria-hidden="true">{{ badge.icon }}</v-icon>
      {{ badge.text }}
    </li>
  </ul>
</template>

<script setup>
import { isCountryCode, flagUrl } from "#shared/utils/countries";

const props = defineProps({
  matchInfo: { type: Object, required: true },
  mobile: { type: Boolean, default: false },
});

const { t, te, locale } = useI18n();
const { teamLogoThumb } = useLogos();
// A logo that didn't load is left out, instead of a broken image.
const failedLogo = ref(null);

// The file names say which background a logo was drawn for ("…_lightmode-png"). Unlabelled ones are
// mostly black, so they count as made for light.
function logoClass(url) {
  if (/allmode/i.test(url)) return null;
  return /darkmode/i.test(url) ? "for-dark" : "for-light";
}

const badges = computed(() => {
  const tournament = props.matchInfo.tournament || {};
  const list = [];

  const tier = String(tournament.tier || "").toLowerCase();
  if (["s", "a", "b", "c", "d"].includes(tier)) {
    list.push({ key: "tier", text: t("match.tier", { tier: tier.toUpperCase() }), title: t("match.tierHint"), tierClass: `tier-${tier}` });
  }

  const league = props.matchInfo.league;
  const logo = league?.image_url && teamLogoThumb(league.image_url);
  if (logo && logo !== failedLogo.value) list.push({ key: "league", logo, logoClass: logoClass(league.image_url), title: league.name });

  if (tournament.name) list.push({ key: "stage", text: tournament.name, icon: "mdi-tournament" });

  const prize = formatPrize(tournament.prizepool, locale.value);
  if (prize) list.push({ key: "prize", text: prize, icon: "mdi-trophy-outline", title: t("match.prizePool") });

  if (tournament.region) {
    const key = `match.regions.${tournament.region}`;
    list.push({ key: "region", text: te(key) ? t(key) : tournament.region, icon: "mdi-earth" });
  }

  // Where a LAN is held. For online events the country is only the organiser's, so it's left out.
  const country = String(tournament.country || "").toUpperCase();
  if (["offline", "online/offline"].includes(tournament.type) && isCountryCode(country)) {
    let name = country;
    try {
      name = new Intl.DisplayNames([locale.value], { type: "region" }).of(country) || country;
    } catch {}
    list.push({ key: "country", text: name, flag: flagUrl(country) });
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

.badge-flag {
  width: 16px;
  height: 12px;
  border-radius: 2px;
  object-fit: cover;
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

.league-logo {
  display: block;
  box-sizing: content-box;
  width: auto;
  max-width: 96px;
  height: 22px;
  object-fit: contain;
}

/* A plate behind a logo drawn for the other theme, or it would vanish into the background. */
[data-theme="dark"] .league-logo.for-light {
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--brj-white);
}

:root:not([data-theme="dark"]) .league-logo.for-dark {
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--brj-black-piano);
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
