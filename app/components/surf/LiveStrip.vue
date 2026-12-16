<template>
  <!-- A surf event on now, on the home page (option B, chosen 2026-12-15): which event and day, the day's call (WSL
       decides each morning, by the waves, whether it runs), the Brazilian in the water and the next one. The whole strip
       is a link to the event's page; a plain click opens it in a modal (useSurfModal). Data: useSurf (server/surf/surf.js).
       "Watch" is that link's sibling, above it, and is there only when one stream is sure to suit the visitor
       (shared/utils/surfWatch.js); the event's page lists every way. -->
  <section class="surf-strip" :aria-label="$t('surf.stripLabel')">
    <a class="strip-hit" :href="surfPath(event.key)" :aria-label="`${event.name}: ${$t('surf.seeEvent')}`" @click="openFromLink($event, event.key)" />
    <div class="main">
      <span class="sport">{{ $t("surf.sport") }} · {{ $t("surf.tour") }}</span>
      <strong class="name">{{ event.name }}</strong>
      <span class="sub">{{ [event.location, dayText].filter(Boolean).join(" · ") }}</span>
    </div>

    <div class="call">
      <span v-if="event.call?.status" class="call-status" :class="`is-${callKey}`">{{ callText }}</span>
      <span v-if="nextCall" class="sub">{{ $t("surf.nextCall", { time: nextCall }) }}</span>
    </div>

    <div class="heats">
      <p v-if="live">
        <span class="dot" aria-hidden="true" /><strong>{{ $t("surf.inWater") }}</strong>
        <SurfSurfers :list="live.surfers" scores highlight />
        <span class="where">{{ heatName(live) }}</span>
      </p>
      <p v-if="next">
        <strong>{{ $t("surf.upNext") }}</strong>
        <SurfSurfers :list="next.surfers" highlight />
        <span class="where">{{ heatName(next) }}</span>
      </p>
      <p v-if="!live && !next" class="sub">{{ $t("surf.noBrazilianHeat") }}</p>
    </div>

    <div class="actions">
      <a v-if="stream" class="watch-link" :href="stream.url" target="_blank" rel="noopener" :aria-label="$t('surf.watch.on', { name: stream.name })">
        <FaIcon name="youtube" />{{ $t("surf.watch.action") }}
      </a>
      <span class="see" :class="{ secondary: stream }" aria-hidden="true">{{ $t("surf.seeEvent") }}</span>
    </div>
  </section>
</template>

<script setup>
import { surfRoundName } from "#shared/utils/surf";
import { surfWatch } from "#shared/utils/surfWatch";
import { translateRound } from "#shared/utils/rounds";

const props = defineProps({ event: { type: Object, required: true } }); // one of useSurf().live

const { t, locale } = useI18n();
const { surfPath, openFromLink } = useSurfModal();
const { timeZone, initialNow } = useClientTime();
const { range, at } = useSurfDates();

const stream = computed(() => surfWatch(props.event, locale.value).find((option) => option.primary) || null);
const live = computed(() => props.event.heats.find((h) => h.state === "live") || null);
const next = computed(() => props.event.heats.find((h) => h.state === "upcoming") || null);
const heatName = (heat) => `${translateRound(surfRoundName(heat.round), locale.value)} · ${t("surf.heat", { n: heat.number })}${/women/i.test(heat.division) ? ` · ${t("surf.women")}` : ""}`;

// "Day 8 of the window, 8–20 Dec"
const dayText = computed(() => {
  const n = Math.floor((initialNow() - at(props.event.start).getTime()) / 86_400_000) + 1;
  return n >= 1 ? t("surf.day", { n, range: range(props.event.start, props.event.end) }) : range(props.event.start, props.event.end);
});

// WSL's words for the call: On, Off, Standby, Completed; anything else as they write it.
const callKey = computed(() => String(props.event.call?.status || "").toLowerCase().replace(/[^a-z]/g, ""));
const callText = computed(() => (["on", "off", "standby", "completed"].includes(callKey.value) ? t(`surf.call.${callKey.value}`) : props.event.call.status));
const nextCall = computed(() => {
  const when = Date.parse(props.event.call?.next || "");
  if (!when || when < initialNow()) return null;
  return new Date(when).toLocaleString(locale.value, { timeZone: timeZone.value, weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false });
});
</script>

<style lang="scss" scoped>
/* The sea in the site's dark blue; the yellow button of the design system. */
.surf-strip {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr) minmax(0, 1.6fr) auto;
  gap: 20px;
  align-items: center;
  padding: 18px 22px;
  border-radius: var(--brj-radius-lg);
  background: linear-gradient(120deg, var(--brj-alt-blue), #0a6f96);
  color: var(--brj-white);
  font-family: var(--brj-font);
}

/* Covers the strip: one link, one spoken label; the button inside is only its look. */
.strip-hit {
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: inherit;

  &:focus-visible {
    outline: 2px solid var(--brj-flag-yellow);
    outline-offset: 2px;
  }
}

.surf-strip:hover .see {
  background: var(--brj-alt-yellow);
}

.main,
.call,
.heats {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.sport {
  color: #9be4ff;
  font-size: 12px;
  font-weight: var(--brj-weight-bold);
}

.name {
  font-size: 22px;
  line-height: 1.15;
}

.sub {
  font-size: 12px;
  opacity: 0.85;
}

.call-status {
  align-self: flex-start;
  padding: 2px 12px;
  border-radius: var(--brj-radius-pill);
  background: rgb(255 255 255 / 16%);
  font-weight: var(--brj-weight-black);

  &.is-on {
    background: var(--brj-alt-green);
    color: var(--brj-alt-blue);
  }

  &.is-off {
    background: rgb(255 255 255 / 10%);
    opacity: 0.85;
  }
}

.heats p {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  align-items: center;
  margin: 0;
  font-size: 14px;
}

.where {
  font-size: 12px;
  opacity: 0.75;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ff3b4f;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
}

/* The way to the stream, over the link that covers the strip. */
.watch-link {
  position: relative;
  z-index: 2;
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 10px 18px;
  border-radius: var(--brj-radius-pill);
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);
  font-weight: var(--brj-weight-bold);
  text-decoration: none;
  white-space: nowrap;

  &:hover {
    background: var(--brj-alt-yellow);
  }

  &:focus-visible {
    outline: 2px solid var(--brj-white);
    outline-offset: 2px;
  }
}

.see {
  padding: 10px 18px;
  border-radius: var(--brj-radius-pill);
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);
  font-weight: var(--brj-weight-bold);
  text-decoration: none;
  white-space: nowrap;
}

.see.secondary,
.surf-strip:hover .see.secondary {
  background: rgb(255 255 255 / 16%);
  color: var(--brj-white);
}

@media (max-width: 960px) {
  .surf-strip {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .heats {
    grid-column: 1 / -1;
  }

  .actions {
    grid-column: 1 / -1;
    justify-self: start;
    justify-content: flex-start;
  }
}

/* Phones: one column, or the day's call squeezes the event's name until they overlap. */
@media (max-width: 520px) {
  .surf-strip {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
