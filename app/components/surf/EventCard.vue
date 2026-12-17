<template>
  <!-- An upcoming surf event among the upcoming match cards (cards/Big.vue's size and parts, owner 2026-12-15): the
       whole event in one card, from its window's dates, with the Brazilians in the draw once it's out. Opens the
       event's page; a plain click opens it in a modal (useSurfModal). The art is ours (the sea in CSS), never a WSL picture. -->
  <div class="surf-card">
    <a class="card-hit" :href="surfPath(event.key)" :aria-label="label" @click="openFromLink($event, event.key)" />
    <div class="card-header" aria-hidden="true">
      <span class="art" />
      <span class="tags">
        <img class="national" src="~/assets/image/br-flag.svg" alt="" />
        <span class="tour">CT</span>
      </span>
      <span class="band">
        <span>{{ event.stop ? $t("surf.stop", { n: event.stop }) : $t("surf.sport") }}</span>
        <span class="when">{{ when }}</span>
      </span>
    </div>
    <div class="card-body" aria-hidden="true">
      <p class="meta">{{ $t("surf.sport") }} · {{ range(event.start, event.end) }}</p>
      <strong class="name">{{ event.name }}</strong>
      <span v-if="event.brazilians.length" class="brazilians">
        <span v-for="name in event.brazilians.slice(0, SHOWN)" :key="name" class="brazilian">
          <img class="flag" :src="surfFlag(BRAZIL)" alt="" width="16" height="11" />{{ name }}
        </span>
        <span v-if="event.brazilians.length > SHOWN" class="more">{{ $t("surf.more", { n: event.brazilians.length - SHOWN }) }}</span>
      </span>
      <span v-else class="meta">{{ event.location }}</span>
    </div>
  </div>
</template>

<script setup>
import { BRAZIL, surfFlag } from "#shared/utils/surf";

const SHOWN = 3;
const props = defineProps({ event: { type: Object, required: true } }); // one of useSurf().upcoming

const { t } = useI18n();
const { surfPath, openFromLink } = useSurfModal();
const { range, at } = useSurfDates();
const { initialNow } = useClientTime();

// "in 50 days": whole days to the window's first day.
const when = computed(() => {
  const days = Math.max(0, Math.ceil((at(props.event.start).getTime() - 12 * 3_600_000 - initialNow()) / 86_400_000));
  return t("surf.inDays", { n: days }, days > 1 ? 2 : days);
});
const label = computed(() => t("surf.cardLabel", { name: props.event.name, range: range(props.event.start, props.event.end), place: props.event.location || "" }));
</script>

<style lang="scss" scoped>
/* The upcoming cards' frame (cards/Big.vue): same border, shadow, header height and band. */
.surf-card {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border: 1px solid var(--brj-cold-gray);
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  box-shadow: var(--brj-shadow-md);
  font-family: var(--brj-font);
  text-align: center;
  transition: box-shadow 0.15s;

  &:hover {
    box-shadow: var(--brj-shadow);
  }

  &:has(.card-hit:focus-visible) {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: 2px;
  }
}

.card-hit {
  position: absolute;
  inset: 0;
  z-index: 1;

  &:focus-visible {
    outline: none;
  }
}

.card-header {
  position: relative;
  flex-shrink: 0;
  height: 88px;
}

/* Our own art: the sea and two crests. */
.art {
  display: block;
  height: calc(100% - 30px);
  background:
    radial-gradient(120% 90% at 85% 120%, rgb(255 255 255 / 35%) 0 30%, transparent 31%),
    radial-gradient(90% 70% at 70% 110%, rgb(255 255 255 / 25%) 0 30%, transparent 31%),
    linear-gradient(160deg, var(--brj-alt-blue), #0a9bc7);
}

.tags {
  position: absolute;
  top: 8px;
  left: 8px;
  display: flex;
  gap: 6px;
  align-items: center;
}

.national {
  width: 24px;
  border-radius: 2px;
  box-shadow: 0 1px 3px rgb(0 0 0 / 40%);
}

.tour {
  padding: 1px 8px;
  border-radius: 4px;
  background: var(--brj-alt-blue);
  color: var(--brj-white);
  font-size: 12px;
  font-weight: var(--brj-weight-bold);
}

.band {
  position: absolute;
  inset: auto 0 0;
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  height: 30px;
  padding: 0 12px;
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);
  font-size: var(--brj-text-body);
  font-weight: var(--brj-weight-bold);
  text-transform: uppercase;
}

.when {
  color: var(--brj-smoke);
  font-weight: var(--brj-weight-regular);
  text-transform: none;
  white-space: nowrap;
}

.card-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  justify-content: center;
  min-height: 0;
  padding: 8px 12px;
}

.meta {
  margin: 0;
  overflow: hidden;
  width: 100%;
  color: var(--brj-fog);
  font-size: var(--brj-text-body);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.name {
  color: var(--brj-black-piano);
  font-size: 17px;
  line-height: 1.2;
}

.brazilians {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  justify-content: center;
  color: var(--brj-black-piano);
  font-size: 12px;
}

.brazilian {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  white-space: nowrap;
}

.flag {
  width: 16px;
  height: 11px;
  border-radius: 2px;
  object-fit: cover;
}

.more {
  color: var(--brj-smoke);
}

/* Phones: the cards are narrower (cards/Big.vue's compact layout). */
@media (max-width: 700px) {
  .name {
    font-size: 14px;
  }

  .band {
    padding: 0 8px;
    font-size: 11px;
  }
}

[data-theme="dark"] .surf-card {
  .name,
  .brazilians {
    color: var(--brj-white);
  }
}
</style>
