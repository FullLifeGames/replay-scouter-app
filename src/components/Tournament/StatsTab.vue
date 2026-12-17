<template>
  <div v-if="present.length === 0" class="tt-note">
    No Teams in this search.
  </div>
  <div v-else class="tt-stack">
    <div v-if="present.length > 1" class="tt-field">
      <span class="tt-label">Stats for</span>
      <div class="tt-chips">
        <button
          v-for="entry in present"
          :key="entry"
          type="button"
          class="tt-chip text"
          :class="{ on: entry === shownFormat }"
          :aria-pressed="entry === shownFormat"
          :title="formatName(entry)"
          @click="emit('update:format', entry)"
        >
          {{ shortenFormatName(formatName(entry)) }}
        </button>
      </div>
      <span class="tt-muted tt-small"
        >Stats show one Format at a time, so that Formats do not mix. The other
        tabs show all chosen Formats together.</span
      >
    </div>
    <div class="tt-line">
      <div class="tt-seg tt-scroll" role="group" aria-label="Statistics">
        <button
          v-for="group in groups"
          :key="group.title"
          type="button"
          :class="{ on: group === shownGroup }"
          :aria-pressed="group === shownGroup"
          @click="emit('update:table', group.ids[0])"
        >
          {{ group.title }}
        </button>
      </div>
      <div
        v-if="shownGroup.variants"
        class="tt-seg tt-sub"
        role="group"
        :aria-label="shownGroup.title"
      >
        <button
          v-for="(label, index) in shownGroup.variants"
          :key="label"
          type="button"
          :class="{ on: shownGroup.ids[index] === shownTable }"
          :aria-pressed="shownGroup.ids[index] === shownTable"
          @click="emit('update:table', shownGroup.ids[index])"
        >
          {{ label }}
        </button>
      </div>
    </div>
    <StatsOverview
      v-if="shownTable === 'overview'"
      :sides="shownSides"
      @require="
        (conditions, about, against) =>
          emit('require', conditions, about, against)
      "
    />
    <UsageOverTime v-else-if="shownTable === 'time'" :sides="shownSides" />
    <StatsTable
      v-else
      :key="shownTable"
      :sides="shownSides"
      :kind="shownTable"
      @require="
        (conditions, about, against) =>
          emit('require', conditions, about, against)
      "
    />
  </div>
</template>

<script setup lang="ts">
import type { Condition } from "@/tournament/filter";
import { shortenFormatName, type GameSide } from "@/tournament/model";
import { tableKinds } from "@/tournament/statistics";
import { allowsTera } from "@/util/formats";

const properties = withDefaults(
  defineProps<{
    /** The sides of a search, of one Format or several. */
    sides: GameSide[];
    /** The Format to show when the sides span several; the one with the most Teams by default. */
    format?: string | null;
    /** The id of the statistic to show. */
    table?: string;
    formatName: (id: string) => string;
  }>(),
  { format: null, table: "overview" },
);

const emit = defineEmits<{
  "update:format": [value: string];
  "update:table": [value: string];
  /** Asks for the Games/Matches of Teams that meet the Conditions; `about` says what they describe. */
  require: [conditions: Condition[], about: string, against?: Condition[]];
}>();

/**
 * The statistics, a tab each; a table and its "by Pokémon" twin share one, with a switch, so that
 * the tabs fit one line.
 */
interface Group {
  title: string;
  /** The tables' ids, the first shown when the tab is chosen. */
  ids: string[];
  /** A label for each table, where the tab has several. */
  variants?: string[];
  /** Only for a Format with Terastallization. */
  tera?: boolean;
}

const known = new Set([
  "overview",
  "combos",
  "time",
  ...tableKinds.map((entry) => entry.id),
]);
const allGroups: Group[] = (
  [
    { title: "Overview", ids: ["overview"] },
    { title: "Pokémon", ids: ["pokemon"] },
    { title: "Combos", ids: ["combos"] },
    {
      title: "Leads",
      ids: ["leads", "lead-pairs"],
      variants: ["Leads", "Lead vs lead"],
    },
    {
      title: "Items",
      ids: ["items", "items-by-pokemon"],
      variants: ["All", "By Pokémon"],
    },
    {
      title: "Moves",
      ids: ["moves", "moves-by-pokemon", "move-combinations"],
      variants: ["All", "By Pokémon", "Combinations"],
    },
    {
      title: "Tera",
      ids: ["tera", "tera-by-pokemon"],
      variants: ["Types", "By Pokémon"],
      tera: true,
    },
    { title: "Usage over time", ids: ["time"] },
  ] satisfies Group[]
).filter((group) => group.ids.every((id) => known.has(id)));

/** The Formats of the sides, the one with the most Teams first. */
const present = computed(() => {
  const counts = new Map<string, number>();
  for (const side of properties.sides) {
    if (side.team !== null) {
      counts.set(side.game.format, (counts.get(side.game.format) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
});
const shownFormat = computed(() =>
  properties.format !== null && present.value.includes(properties.format)
    ? properties.format
    : present.value[0],
);
const shownSides = computed(() =>
  present.value.length > 1
    ? properties.sides.filter((side) => side.game.format === shownFormat.value)
    : properties.sides,
);
import { statsContextKey } from "./scouting";

const statsContext = inject(statsContextKey, null);

const groups = computed(() =>
  allGroups.filter(
    (group) =>
      (!group.tera || allowsTera(shownFormat.value)) &&
      (!statsContext?.hideWinRate || !group.ids.includes("leads")),
  ),
);
const shownGroup = computed(
  () =>
    groups.value.find((group) => group.ids.includes(properties.table)) ??
    groups.value[0],
);
const shownTable = computed(() =>
  shownGroup.value.ids.includes(properties.table)
    ? properties.table
    : shownGroup.value.ids[0],
);
</script>
