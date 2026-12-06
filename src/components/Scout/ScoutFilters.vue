<template>
  <details class="tt-filters" :open="wide || expanded" @toggle="onToggle">
    <summary>Filters ({{ scout.refinements.value }} set)</summary>
    <div class="sv-fgrid">
      <p class="tt-muted tt-small" style="margin: 0">
        These filter the Games read so far, at once.
      </p>
      <div class="tt-field">
        <span class="tt-label">Formats in the results</span>
        <div
          v-if="formatRows.length === 0 && scout.loading.value"
          class="tt-muted tt-small"
        >
          The Formats show once the first Games are read.
        </div>
        <div class="tt-chips">
          <button
            v-for="row in formatRows"
            :key="row.id"
            type="button"
            class="tt-chip text"
            :class="{ on: refine.formats.includes(row.id) }"
            :aria-pressed="refine.formats.includes(row.id)"
            :title="scout.formatName(row.id)"
            @click="toggle('formats', row.id)"
          >
            {{ scout.shortFormat(row.id) }}
            <span class="tt-muted">{{ formatCount(row.games) }}</span>
          </button>
        </div>
      </div>

      <div v-if="searchedNames.length > 1" class="tt-field">
        <span class="tt-label">Player</span>
        <div class="tt-chips">
          <button
            v-for="name in searchedNames"
            :key="name"
            type="button"
            class="tt-chip text"
            :class="{ on: refine.players.includes(name) }"
            :aria-pressed="refine.players.includes(name)"
            @click="toggle('players', name)"
          >
            {{ name }}
          </button>
        </div>
      </div>

      <ConditionPicker
        id="sv-has"
        label="Team has"
        which="has"
        :groups="refine.has"
        :vocabulary="scout.vocabulary.value"
        :carriers-of="scout.carriersOfMine"
        @update="(has) => scout.refine({ has })"
      />

      <div class="tt-field">
        <span class="tt-label">That Team</span>
        <div class="tt-seg">
          <button
            v-for="[value, label] in outcomes"
            :key="value"
            type="button"
            :class="{ on: refine.outcome === value }"
            @click="scout.refine({ outcome: value })"
          >
            {{ label }}
          </button>
        </div>
      </div>

      <ConditionPicker
        id="sv-against"
        label="Against a Team with"
        which="against"
        :groups="refine.against"
        :vocabulary="scout.theirVocabulary.value"
        :carriers-of="scout.carriersOfTheirs"
        @update="(against) => scout.refine({ against })"
      />

      <div class="tt-field">
        <label class="tt-label" for="sv-opponent">Opponent</label>
        <input
          id="sv-opponent"
          class="tt-text"
          list="sv-opponents"
          placeholder="Any opponent"
          :value="refine.opponent"
          @input="
            scout.refine({
              opponent: ($event.target as HTMLInputElement).value,
            })
          "
        />
        <datalist id="sv-opponents">
          <option v-for="row in opponents" :key="row.key" :value="row.key" />
        </datalist>
      </div>

      <div class="tt-field">
        <span class="tt-label">Ended by</span>
        <div class="tt-seg">
          <button
            v-for="[value, label] in ends"
            :key="value"
            type="button"
            :class="{ on: refine.ended === value }"
            @click="scout.refine({ ended: value })"
          >
            {{ label }}
          </button>
        </div>
      </div>

      <div class="tt-field">
        <span class="tt-label">Ladder</span>
        <div class="tt-seg">
          <button
            v-for="[value, label] in rateds"
            :key="value"
            type="button"
            :class="{ on: refine.rated === value }"
            @click="scout.refine({ rated: value })"
          >
            {{ label }}
          </button>
        </div>
      </div>

      <button
        v-if="scout.refinements.value > 0"
        type="button"
        class="tt-btn link"
        style="justify-self: start"
        @click="scout.clearRefinements()"
      >
        Clear filters
      </button>
    </div>
  </details>
</template>

<script setup lang="ts">
import { opponentsOf } from "@/scout/games";
import type { Ended, Rated } from "@/scout/search";
import type { ScoutView } from "@/scout/useScout";
import type { Outcome } from "@/tournament/filter";
import { formatCount } from "@/tournament/model";

const properties = defineProps<{ scout: ScoutView }>();

// on a phone the filters fold away; next to the results they are always open
const wide = useMediaQuery("(min-width: 901px)");
const expanded = ref(false);

/** Keeps what the visitor chose on a phone; the panel opening by itself on a wide screen is no choice. */
const onToggle = (event: Event) => {
  if (!wide.value) {
    expanded.value = (event.target as HTMLDetailsElement).open;
  }
};

const refine = computed(() => properties.scout.state.value.refine);

const outcomes: [Outcome, string][] = [
  ["any", "Won or lost"],
  ["won", "Won"],
  ["lost", "Lost"],
];
const ends: [Ended, string][] = [
  ["any", "Any"],
  ["faint", "All fainted"],
  ["forfeit", "Forfeit"],
  ["timer", "Timer"],
];
const rateds: [Rated, string][] = [
  ["any", "Any"],
  ["rated", "Rated"],
  ["unrated", "Unrated"],
];

/** The Formats in the order the first page set: chips that keep their place while more Games load. */
const formatRows = computed(() => {
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  for (const scouted of properties.scout.loaded.value) {
    if (!seen.has(scouted.game.id)) {
      seen.add(scouted.game.id);
      counts.set(
        scouted.game.format,
        (counts.get(scouted.game.format) ?? 0) + 1,
      );
    }
  }
  return properties.scout.formatOrder.value
    .filter((id) => counts.has(id))
    .map((id) => ({ id, games: counts.get(id) ?? 0 }));
});

const searchedNames = computed(
  () => properties.scout.state.value.search?.names ?? [],
);

const opponents = computed(() =>
  opponentsOf(properties.scout.loaded.value).slice(0, 200),
);

const toggle = (key: "formats" | "players", value: string) => {
  const chosen = refine.value[key];
  properties.scout.refine({
    [key]: chosen.includes(value)
      ? chosen.filter((other) => other !== value)
      : [...chosen, value],
  });
};
</script>
