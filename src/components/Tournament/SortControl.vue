<template>
  <span class="tt-line">
    <label class="tt-label" for="tt-sort">Sort by</label>
    <select
      id="tt-sort"
      :value="sort"
      @change="
        emit(
          'update',
          ($event.target as HTMLSelectElement).value as SortKey,
          false,
        )
      "
    >
      <option v-for="entry in sortKeys" :key="entry.key" :value="entry.key">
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

/** The one sort key with its direction, shared by the Matches (or Games) and the Teams tab. */
const properties = defineProps<{ sort: SortKey; reversed: boolean }>();

const emit = defineEmits<{ update: [sort: SortKey, reversed: boolean] }>();

const turned: Record<SortKey, string> = {
  date: "oldest first",
  format: "Z to A",
  player: "Z to A",
  games: "fewest first",
  rating: "lowest first",
  views: "fewest first",
};

const direction = computed(() =>
  properties.reversed
    ? turned[properties.sort]
    : (sortKeys.find((entry) => entry.key === properties.sort)?.usual ?? ""),
);
</script>
