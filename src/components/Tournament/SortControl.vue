<template>
  <span class="tt-line">
    <label class="tt-label" :for="id">Sort by</label>
    <select
      :id="id"
      :value="sort"
      @change="
        emit(
          'update',
          ($event.target as HTMLSelectElement).value as SortKey,
          false,
        )
      "
    >
      <option v-for="entry in available" :key="entry.key" :value="entry.key">
        {{ entry.label }}
      </option>
    </select>
    <button
      type="button"
      class="tt-btn"
      :aria-pressed="reversed"
      title="Turn the order around"
      @click="emit('update', sort, !reversed)"
    >
      {{ reversed ? "↑" : "↓" }} {{ direction }}
    </button>
  </span>
</template>

<script setup lang="ts">
import { sortKeys, type SortKey } from "@/tournament/filter";

const defaultKeys: SortKey[] = [
  "date",
  "format",
  "player",
  "games",
  "rating",
  "views",
];

/** The sort key with its direction, scoped to the keys meaningful for the active tab. */
const properties = withDefaults(
  defineProps<{
    sort: SortKey;
    reversed: boolean;
    keys?: SortKey[];
    id?: string;
  }>(),
  {
    keys: undefined,
    id: "tt-sort",
  },
);

const emit = defineEmits<{ update: [sort: SortKey, reversed: boolean] }>();

const available = computed(() => {
  const allowed = properties.keys ?? defaultKeys;
  const list = allowed
    .map((key) => sortKeys.find((entry) => entry.key === key))
    .filter((entry): entry is (typeof sortKeys)[number] => entry !== undefined);
  // Always keep the currently selected sort visible if a URL explicitly asked for it
  if (!list.some((entry) => entry.key === properties.sort)) {
    const current = sortKeys.find((entry) => entry.key === properties.sort);
    if (current) {
      list.unshift(current);
    }
  }
  return list;
});

const turned: Record<SortKey, string> = {
  date: "oldest first",
  format: "Z to A",
  player: "Z to A",
  games: "fewest first",
  rating: "lowest first",
  views: "fewest first",
  turns: "shortest first",
  winrate: "lowest first",
};

const direction = computed(() =>
  properties.reversed
    ? turned[properties.sort]
    : (sortKeys.find((entry) => entry.key === properties.sort)?.usual ?? ""),
);
</script>
