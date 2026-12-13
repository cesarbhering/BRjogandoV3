<template>
  <!-- Who was ahead in gold, minute by minute: above the line the first team, below it the second. Pointer, touch or
       the arrow keys read any minute; the same numbers are in a table for screen readers. -->
  <figure class="gold">
    <figcaption>
      <span class="gold-title">{{ $t("gameDetails.gold") }}</span>
      <span v-for="(team, i) in teams" :key="i" class="key"><span class="swatch" :class="`side-${i}`" aria-hidden="true" />{{ team }}</span>
    </figcaption>
    <div ref="box" class="plot" tabindex="0" role="img" :aria-label="summary" @pointermove="read" @pointerdown="read" @pointerleave="$event.pointerType === 'mouse' && (at = null)" @keydown="step" @blur="at = null">
      <svg :viewBox="`0 0 ${width} ${HEIGHT}`" :height="HEIGHT" width="100%" aria-hidden="true">
        <defs>
          <clipPath :id="`${uid}-0`"><rect x="0" y="0" :width="width" :height="zero" /></clipPath>
          <clipPath :id="`${uid}-1`"><rect x="0" :y="zero" :width="width" :height="HEIGHT - zero" /></clipPath>
        </defs>
        <g class="grid">
          <line v-for="tick in yTicks" :key="tick" :x1="LEFT" :x2="width" :y1="y(tick)" :y2="y(tick)" :class="{ zero: !tick }" />
          <text v-for="tick in yTicks" :key="`t${tick}`" :x="LEFT - 6" :y="y(tick) + 4" text-anchor="end">{{ short(Math.abs(tick)) }}</text>
          <text v-for="(tick, i) in xTicks" :key="`x${tick}`" :x="x(tick)" :y="HEIGHT - 4" :text-anchor="i ? 'middle' : 'start'">{{ tick + start }}{{ i ? "" : " min" }}</text>
        </g>
        <g v-for="i in [0, 1]" :key="i" :clip-path="`url(#${uid}-${i})`" :class="`side-${i}`">
          <path class="area" :d="area" />
          <path class="line" :d="line" />
        </g>
        <g v-if="at != null">
          <line class="cross" :x1="x(at)" :x2="x(at)" :y1="TOP" :y2="HEIGHT - BOTTOM" />
          <circle class="dot" :class="`side-${values[at] >= 0 ? 0 : 1}`" :cx="x(at)" :cy="y(values[at])" r="5" />
        </g>
      </svg>
      <div v-if="at != null" class="tip" :style="{ left: `${tipLeft}px` }">
        <strong>{{ values[at] ? `+${full(Math.abs(values[at]))}` : $t("gameDetails.even") }}</strong>
        <span><template v-if="values[at]">{{ teams[values[at] > 0 ? 0 : 1] }} · </template>{{ $t("gameDetails.minute", { n: at + start }) }}</span>
      </div>
    </div>
    <table class="sr-only">
      <caption>{{ $t("gameDetails.gold") }}</caption>
      <tbody>
        <tr v-for="minute in tableMinutes" :key="minute">
          <th scope="row">{{ $t("gameDetails.minute", { n: minute + start }) }}</th>
          <td>{{ values[minute] ? `${teams[values[minute] > 0 ? 0 : 1]} +${full(Math.abs(values[minute]))}` : $t("gameDetails.even") }}</td>
        </tr>
      </tbody>
    </table>
  </figure>
</template>

<script setup>
const props = defineProps({
  values: { type: Array, required: true }, // the first team's advantage each minute; negative: the second's
  teams: { type: Array, required: true }, // [name, name]
  start: { type: Number, default: 0 }, // the minute of the first value (a live game seen from its middle)
});

const HEIGHT = 190;
const TOP = 8;
const BOTTOM = 22;
const LEFT = 44;
const RIGHT = 8;

const { t, locale } = useI18n();
const uid = useId();
const box = ref(null);
const width = ref(640);
let observer = null;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => (width.value = Math.max(240, Math.round(entry.contentRect.width))));
  observer.observe(box.value);
});
onBeforeUnmount(() => observer?.disconnect());

const full = (n) => n.toLocaleString(locale.value);
const short = (n) => new Intl.NumberFormat(locale.value, { notation: "compact", maximumFractionDigits: 1 }).format(n);

// Round steps that give two to four lines, on both sides of zero only as far as the data goes.
const range = computed(() => {
  const low = Math.min(0, ...props.values);
  const high = Math.max(0, ...props.values);
  const step = [1000, 2000, 5000, 10_000, 20_000, 50_000, 100_000].find((s) => (high - low) / s <= 4) || 200_000;
  return { step, low: Math.floor(low / step) * step, high: Math.ceil(high / step) * step || step };
});
const yTicks = computed(() => {
  const ticks = [];
  for (let value = range.value.low; value <= range.value.high; value += range.value.step) ticks.push(value || 0);
  return ticks;
});
const last = computed(() => props.values.length - 1);
// Positions in values: the first one, then every round 10 (5 in a short stretch) minutes.
const xTicks = computed(() => {
  const step = last.value > 20 ? 10 : 5;
  const ticks = [0];
  for (let i = step - (props.start % step); i <= last.value; i += step) if (i >= step / 2) ticks.push(i);
  return ticks;
});
const x = (minute) => LEFT + (minute / last.value) * (width.value - LEFT - RIGHT);
const y = (value) => TOP + ((range.value.high - value) / (range.value.high - range.value.low)) * (HEIGHT - TOP - BOTTOM);
const zero = computed(() => y(0));
const line = computed(() => props.values.map((value, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(value).toFixed(1)}`).join(""));
const area = computed(() => `${line.value}L${x(last.value).toFixed(1)} ${zero.value}L${x(0)} ${zero.value}Z`);

// ---- Reading a minute ----
const at = ref(null);
watch(() => props.values.length, (length) => at.value >= length && (at.value = null));
function read(event) {
  const left = event.clientX - box.value.getBoundingClientRect().left;
  at.value = Math.min(last.value, Math.max(0, Math.round(((left - LEFT) / (width.value - LEFT - RIGHT)) * last.value)));
}
function step(event) {
  const moves = { ArrowRight: 1, ArrowLeft: -1 };
  if (!(event.key in moves)) return;
  event.preventDefault();
  at.value = at.value == null ? (moves[event.key] > 0 ? 0 : last.value) : Math.min(last.value, Math.max(0, at.value + moves[event.key]));
}
const tipLeft = computed(() => Math.min(width.value - 90, Math.max(90, x(at.value))));
const tableMinutes = computed(() => [...xTicks.value.filter((m) => m && m !== last.value), last.value]);

// "Biggest lead: Team Liquid, 15,386 at minute 41."
const summary = computed(() => {
  const best = props.values.reduce((top, value, i) => (Math.abs(value) > Math.abs(props.values[top]) ? i : top), 0);
  return t("gameDetails.goldSummary", { team: props.teams[props.values[best] >= 0 ? 0 : 1], gold: full(Math.abs(props.values[best])), n: best + props.start });
});
</script>

<style lang="scss" scoped>
/* The two teams' colours, checked for colour blindness and contrast on our light and dark surfaces. */
.gold {
  --side-0: #2a78d6;
  --side-1: #d9480f;

  margin: 0;
}

[data-theme="dark"] .gold {
  --side-0: #3987e5;
  --side-1: #e8590c;
}

.sr-only {
  position: absolute;
  overflow: hidden;
  width: 1px;
  height: 1px;
  clip-path: inset(50%);
}

figcaption {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  align-items: center;
  margin-bottom: 6px;
  font-size: 12px;
}

.gold-title {
  margin-right: auto;
  font-weight: var(--brj-weight-bold);
}

.key {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

.swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;

  &.side-0 {
    background: var(--side-0);
  }

  &.side-1 {
    background: var(--side-1);
  }
}

.plot {
  position: relative;
  border-radius: 6px;
  cursor: crosshair;
  touch-action: pan-y; /* reading sideways, scrolling up and down */

  &:focus-visible {
    outline: 2px solid var(--side-0);
    outline-offset: 2px;
  }
}

svg {
  display: block;
}

.grid {
  line {
    stroke: currentcolor;
    stroke-opacity: 0.1;
  }

  line.zero {
    stroke-opacity: 0.45;
  }

  text {
    fill: currentcolor;
    fill-opacity: 0.65;
    font-family: var(--brj-font);
    font-size: 11px;
  }
}

.line {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 2;
}

.area {
  fill-opacity: 0.14;
}

.side-0 {
  .line {
    stroke: var(--side-0);
  }

  .area {
    fill: var(--side-0);
  }
}

.side-1 {
  .line {
    stroke: var(--side-1);
  }

  .area {
    fill: var(--side-1);
  }
}

.cross {
  stroke: currentcolor;
  stroke-opacity: 0.4;
}

.dot {
  stroke: var(--brj-white);
  stroke-width: 2;

  &.side-0 {
    fill: var(--side-0);
  }

  &.side-1 {
    fill: var(--side-1);
  }
}

.tip {
  position: absolute;
  top: 4px;
  display: flex;
  flex-direction: column;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--brj-alt-blue);
  box-shadow: 0 4px 14px rgb(0 0 0 / 30%), 0 0 0 1px rgb(255 255 255 / 15%);
  color: var(--brj-white);
  font-size: 12px;
  pointer-events: none;
  transform: translateX(-50%);
  white-space: nowrap;

  strong {
    font-size: 15px;
    font-variant-numeric: tabular-nums;
  }
}
</style>
