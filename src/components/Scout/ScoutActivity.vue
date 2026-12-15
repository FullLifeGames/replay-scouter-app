<template>
  <div ref="box" class="sv-activity">
    <div v-if="months.length > 18" class="sv-aspan">
      <div class="tt-seg tt-sub" role="group" aria-label="Activity timeframe">
        <button
          v-for="[value, label] in spans"
          :key="value"
          type="button"
          :class="{ on: span === value }"
          @click="span = value"
        >
          {{ label }}
        </button>
      </div>
    </div>
    <div ref="plot" class="sv-aplot">
      <svg
        v-if="visible.length > 0"
        :width="width"
        :height="height"
        role="img"
        :aria-label="summary"
        tabindex="0"
        @pointerleave="hovered = null"
        @focus="step(0)"
        @blur="hovered = null"
        @keydown.left.prevent="step(-1)"
        @keydown.right.prevent="step(1)"
        @keydown.enter.prevent="pickHovered"
        @keydown.space.prevent="pickHovered"
      >
        <g class="sv-agrid">
          <template v-for="tick in ticks" :key="tick">
            <line :x1="left" :x2="width - right" :y1="y(tick)" :y2="y(tick)" />
            <text :x="left - 6" :y="y(tick)" dy="0.32em" text-anchor="end">
              {{ tick }}
            </text>
          </template>
          <template v-for="label in labels" :key="label.index">
            <line
              :x1="label.x"
              :x2="label.x"
              :y1="height - bottom"
              :y2="height - bottom + 4"
            />
            <text
              :x="label.x"
              :y="height - 4"
              :text-anchor="label.anchor"
              class="sv-axis"
            >
              {{ label.text }}
            </text>
          </template>
        </g>
        <rect
          v-if="selectedIndex !== -1"
          class="sv-aselected"
          :x="bandBoxX(selectedIndex)"
          :y="top"
          :width="bandBoxWidth"
          :height="plotHeight"
        />
        <rect
          v-if="hovered !== null"
          class="sv-aband"
          :x="bandBoxX(hovered)"
          :y="top"
          :width="bandBoxWidth"
          :height="plotHeight"
        />
        <template v-for="(entry, index) in visible" :key="entry.month">
          <template v-if="entry.won + entry.lost > 0 && entry.games > 0">
            <!-- Total column in neutral/loss tint, with won segment anchored at the baseline -->
            <path
              class="sv-abar sv-abar-loss"
              :class="{ on: index === hovered }"
              :d="barPath(index, entry.games)"
            />
            <path
              v-if="entry.won > 0"
              class="sv-abar sv-abar-win"
              :class="{ on: index === hovered }"
              :d="barPath(index, entry.won)"
            />
          </template>
          <path
            v-else
            class="sv-abar"
            :class="{ on: index === hovered }"
            :d="barPath(index, entry.games)"
          />
        </template>
        <text
          v-if="peak !== null"
          class="sv-apeak"
          :x="left + peak * band + band / 2"
          :y="y(visible[peak].games) - 4"
          text-anchor="middle"
        >
          {{ visible[peak].games }}
        </text>
        <rect
          v-for="(entry, index) in visible"
          :key="`hit-${entry.month}`"
          class="sv-ahit"
          :class="{ clickable: entry.games > 0 }"
          :x="left + index * band"
          :y="top"
          :width="band"
          :height="plotHeight + bottom"
          @pointerenter="hovered = index"
          @click="entry.games > 0 && emit('pick', entry.month)"
        />
      </svg>
      <div
        v-if="hovered !== null && visible[hovered]"
        class="sv-atip"
        :style="{ left: `${tipLeft}px` }"
        aria-live="polite"
      >
        <b>{{ gamesText(visible[hovered].games) }}</b>
        <span>· {{ monthText(visible[hovered].month) }}</span>
        <span v-if="visible[hovered].won + visible[hovered].lost > 0">
          · {{ visible[hovered].won }}–{{ visible[hovered].lost }}</span
        >
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Month } from "@/scout/games";

/** The Games of each month as stacked Won/Lost columns, clickable to filter Games to that month. */
const properties = withDefaults(
  defineProps<{
    months: Month[];
    selectedMonth?: string;
  }>(),
  { selectedMonth: "" },
);

const emit = defineEmits<{ pick: [month: string] }>();

type Span = "6m" | "1y" | "all";
const spans: [Span, string][] = [
  ["6m", "6M"],
  ["1y", "1Y"],
  ["all", "All"],
];
const span = ref<Span>("all");

const visible = computed(() => {
  if (span.value === "6m") {
    return properties.months.slice(-6);
  }
  if (span.value === "1y") {
    return properties.months.slice(-12);
  }
  return properties.months;
});

const selectedIndex = computed(() =>
  properties.selectedMonth
    ? visible.value.findIndex(
        (entry) => entry.month === properties.selectedMonth,
      )
    : -1,
);

const box = ref<HTMLElement | null>(null);
const { width: boxWidth } = useElementSize(box);

// as tall as the card leaves room for (beside a taller card in the row), within these bounds;
// measuring border-box matches offsetHeight on initial mount, avoiding a first-frame jump
const plot = ref<HTMLElement | null>(null);
const { height: plotBoxHeight } = useElementSize(
  plot,
  { width: 0, height: 0 },
  { box: "border-box" },
);
const tipBand = 30;
const minHeight = 144;
const maxHeight = 300;
const height = computed(() =>
  Math.min(
    maxHeight,
    Math.max(minHeight, Math.round(plotBoxHeight.value) - tipBand),
  ),
);
const top = 16;
const bottom = 20;
const left = 30;
const right = 4;
const plotHeight = computed(() => height.value - top - bottom);

const width = computed(() => Math.max(200, Math.round(boxWidth.value)));
const band = computed(
  () => (width.value - left - right) / Math.max(1, visible.value.length),
);
const bandBoxWidth = computed(() => Math.min(band.value, 44));
const bandBoxX = (index: number) =>
  left + index * band.value + (band.value - bandBoxWidth.value) / 2;

/** Round steps of 1, 2 or 5 times a power of ten, at most three above zero. */
const ticks = computed(() => {
  let most = 1;
  for (const entry of visible.value) {
    if (entry.games > most) {
      most = entry.games;
    }
  }
  let size = 1;
  for (;;) {
    for (const factor of [1, 2, 5]) {
      const tick = factor * size;
      if (Math.ceil(most / tick) <= 3) {
        const count = Math.ceil(most / tick);
        return Array.from({ length: count + 1 }, (_, index) => index * tick);
      }
    }
    size *= 10;
  }
});
const scaleTop = computed(() => ticks.value.at(-1)!);
const y = (value: number) =>
  top + plotHeight.value - (value / scaleTop.value) * plotHeight.value;

/** A column with a rounded top, square at the baseline, as wide as fits with a gap, at most 26px. */
const barPath = (index: number, games: number) => {
  if (games <= 0) {
    return "";
  }
  const barWidth = Math.min(26, Math.max(1.5, band.value - 2));
  const x = left + index * band.value + (band.value - barWidth) / 2;
  const base = top + plotHeight.value;
  const tip = y(games);
  const radius = Math.min(4, barWidth / 2, base - tip);
  return [
    `M${x},${base}`,
    `V${tip + radius}`,
    `Q${x},${tip} ${x + radius},${tip}`,
    `H${x + barWidth - radius}`,
    `Q${x + barWidth},${tip} ${x + barWidth},${tip + radius}`,
    `V${base}`,
    "Z",
  ].join(" ");
};

const monthNames = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const monthText = (month: string) => {
  const [year, number] = month.split("-");
  return `${monthNames[Number(number) - 1]} ${year}`;
};
const gamesText = (games: number) =>
  games === 0 ? "No Games" : `${games} ${games === 1 ? "Game" : "Games"}`;

/**
 * The x axis: each January's year, and the first month's when its year has no January in sight; for
 * a short span the months too. Labels that would touch the one before are left out.
 */
const labels = computed(() => {
  const short = visible.value.length <= 15;
  const kept: {
    index: number;
    x: number;
    text: string;
    anchor: string;
    year: boolean;
  }[] = [];
  for (const [index, entry] of visible.value.entries()) {
    const [year, number] = entry.month.split("-");
    const january = number === "01";
    let text: string | null = null;
    if (january || index === 0) {
      text =
        short && !january ? `${monthNames[Number(number) - 1]} ${year}` : year;
    } else if (short) {
      text = monthNames[Number(number) - 1];
    }
    if (text === null) {
      continue;
    }
    const x = short
      ? left + index * band.value + band.value / 2
      : left + index * band.value;
    const label = {
      index,
      x,
      text,
      anchor: short ? "middle" : "start",
      year: january || index === 0,
    };
    const previous = kept.at(-1);
    const room = text.length * 6.5 + 8;
    if (previous && x - previous.x < room) {
      // a January wins over the first month's year
      if (january && previous.index === 0) {
        kept[kept.length - 1] = label;
      }
      continue;
    }
    kept.push(label);
  }
  return kept;
});

/** The busiest month, labelled with its count. */
const peak = computed(() => {
  let best: number | null = null;
  for (const [index, entry] of visible.value.entries()) {
    if (
      entry.games > 0 &&
      (best === null || entry.games > visible.value[best].games)
    ) {
      best = index;
    }
  }
  return best;
});

const summary = computed(() => {
  const months = visible.value;
  if (months.length === 0) {
    return "";
  }
  const busiest =
    peak.value === null
      ? ""
      : `, most in ${monthText(months[peak.value].month)} (${months[peak.value].games})`;
  return `Games per month, ${monthText(months[0].month)} to ${monthText(months.at(-1)!.month)}${busiest}. Arrow keys go through the months; Enter filters to that month.`;
});

const hovered = ref<number | null>(null);
watch(visible, () => {
  hovered.value = null;
});
const step = (by: number) => {
  const last = visible.value.length - 1;
  if (last < 0) {
    return;
  }
  hovered.value = Math.min(last, Math.max(0, (hovered.value ?? last) + by));
};
const pickHovered = () => {
  if (hovered.value !== null) {
    const entry = visible.value[hovered.value];
    if (entry && entry.games > 0) {
      emit("pick", entry.month);
    }
  }
};

/** The tooltip over the column, kept inside the box. */
const tipLeft = computed(() => {
  if (hovered.value === null) {
    return 0;
  }
  const center = left + hovered.value * band.value + band.value / 2;
  return Math.min(Math.max(center, 96), Math.max(96, width.value - 96));
});
</script>
