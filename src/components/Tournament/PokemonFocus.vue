<template>
  <div class="tt-stack">
    <div v-if="!inline" class="tt-line">
      <IconRenderer :name="name" />
      <h3 style="font-size: 18px">{{ name }}</h3>
    </div>
    <div class="tt-small tt-muted">
      On {{ formatCount(detail.use) }} Teams ({{
        percent(detail.use, total)
      }})<template v-if="!hideWinRate"
        >, won {{ percent(detail.wins, detail.decided) }} of their
        Games</template
      >.
    </div>
    <div v-if="timeline.months.length > 1" style="max-width: 420px">
      <div class="tt-label">Usage per month</div>
      <UsageChart
        :timeline="timeline"
        :aspect-ratio="2.4"
        :label="`Usage of ${name} per month, from ${timeline.months[0]} to ${timeline.months.at(-1)}`"
      />
    </div>
    <div class="tt-detailgrid">
      <div
        v-for="block in blocks.filter((entry) => entry.rows.length > 0)"
        :key="block.title"
        class="tt-kv"
      >
        <div class="tt-label">{{ block.title }}</div>
        <div v-for="row in block.rows" :key="row.key">
          <button
            v-if="block.conditions"
            type="button"
            class="tt-rowname"
            :title="
              block.title === 'Teammates'
                ? `Show the ${unit} with ${name} and ${row.key}`
                : `Show the ${unit} with ${row.key} on ${name} · ${leaveOutKey}+click: the ${unit} without`
            "
            @click="pickBlock(block, row.key, $event)"
          >
            {{ row.key }}
          </button>
          <span v-else>{{ row.key }}</span>
          <span class="tt-muted">{{
            percent(row.use, block.total ?? detail.use)
          }}</span>
        </div>
      </div>
    </div>
    <div v-if="!hideWinRate && matchups.length >= 2" class="tt-two">
      <div class="tt-kv">
        <div class="tt-label">Does well against</div>
        <div v-for="row in matchups.slice(0, 4)" :key="row.key">
          <span class="tt-line" style="gap: 4px"
            ><IconRenderer :name="row.key" />{{ row.key }}</span
          >
          <span class="tt-wr good">{{ percent(row.wins, row.decided) }}</span>
        </div>
      </div>
      <div class="tt-kv">
        <div class="tt-label">Struggles against</div>
        <div v-for="row in matchups.slice(-4).toReversed()" :key="row.key">
          <span class="tt-line" style="gap: 4px"
            ><IconRenderer :name="row.key" />{{ row.key }}</span
          >
          <span class="tt-wr bad">{{ percent(row.wins, row.decided) }}</span>
        </div>
      </div>
    </div>
    <div class="tt-line">
      <button
        type="button"
        class="tt-btn primary"
        :title="`${leaveOutKey}+click: the ${unit} without ${name}`"
        @click="
          emit(
            'require',
            [{ kind: 'pokemon', name, exclude: leavesOut($event) }],
            name,
          )
        "
      >
        Show its {{ unit }} →
      </button>
      <span class="tt-muted tt-small tt-clickhint">{{ leaveOutHint }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { leaveOutHint, leaveOutKey, leavesOut, leftOut } from "@/util/leaveOut";
import type { Condition } from "@/tournament/filter";
import { formatCount, type GameSide } from "@/tournament/model";
import {
  moveCombinationConditions,
  pokemonDetail,
  share,
  usageOverTime,
  type Row,
} from "@/tournament/statistics";
import { allowsTera } from "@/util/formats";
import { scoutingKey, statsContextKey } from "./scouting";

const properties = withDefaults(
  defineProps<{
    name: string;
    sides: GameSide[];
    /** Inside a table row: without the heading. */
    inline?: boolean;
  }>(),
  { inline: false },
);

const scouting = inject(scoutingKey, false);
const statsContext = inject(statsContextKey, null);
const unit = computed(
  () => statsContext?.unit ?? (scouting ? "Games" : "Matches"),
);
const hideWinRate = computed(() => statsContext?.hideWinRate ?? false);

const emit = defineEmits<{
  /** Asks for the Games/Matches of Teams that meet the Conditions; `about` says what they describe. */
  require: [conditions: Condition[], about: string, against?: Condition[]];
}>();

const percent = (part: number, whole: number) => {
  const value = share(part, whole) * 100;
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)}%`;
};

const detail = computed(() => pokemonDetail(properties.name, properties.sides));
const total = computed(
  () => properties.sides.filter((side) => side.team !== null).length,
);

const timeline = computed(() =>
  usageOverTime(
    properties.sides,
    [{ kind: "pokemon", name: properties.name, exclude: false }],
    (condition) => condition.name,
  ),
);

const on = (kind: Condition["kind"]) => (value: string) => [
  { kind, name: value, on: properties.name, exclude: false } as Condition,
];

// Tera types where a Format of the sides has Tera; a posted Set names one in any Format
const tera = computed(() =>
  properties.sides.some((side) => allowsTera(side.game.format)),
);

const blocks = computed<
  {
    title: string;
    rows: Row[];
    /** What the shares are taken of, where it is not every Team with the Pokémon. */
    total?: number;
    conditions?: (key: string) => Condition[];
  }[]
>(() => [
  {
    title: "Items",
    rows: detail.value.items.rows.slice(0, 6),
    conditions: on("item"),
  },
  {
    title: "Moves",
    rows: detail.value.moves.rows.slice(0, 8),
    conditions: on("move"),
  },
  {
    title: "Moves together",
    rows: detail.value.moveCombinations.rows.slice(0, 6),
    total: detail.value.moveCombinations.total,
    conditions: (key) => moveCombinationConditions(properties.name, key),
  },
  {
    title: "Tera types",
    rows: tera.value ? detail.value.teras.rows.slice(0, 6) : [],
    conditions: on("tera"),
  },
  {
    title: "Abilities",
    rows: detail.value.abilities.rows.slice(0, 4),
    conditions: on("ability"),
  },
  {
    title: "Teammates",
    rows: detail.value.teammates.rows.slice(0, 8),
    conditions: (key) => [
      { kind: "pokemon", name: properties.name, exclude: false },
      { kind: "pokemon", name: key, exclude: false },
    ],
  },
]);

const pickBlock = (
  block: { title: string; conditions?: (key: string) => Condition[] },
  key: string,
  event: MouseEvent,
) => {
  if (!block.conditions) {
    return;
  }
  const base = block.conditions(key);
  const conditions = (leavesOut(event) ? leftOut(base) : null) ?? base;
  const about =
    block.title === "Teammates"
      ? `${properties.name} + ${key}`
      : `${properties.name} with ${key}`;
  emit("require", conditions, about);
};

/** The Pokémon met often enough to say something, best win rate first. */
const matchups = computed(() =>
  detail.value.opponents.rows
    .filter((row) => row.decided >= 8)
    .sort((a, b) => share(b.wins, b.decided) - share(a.wins, a.decided)),
);
</script>
