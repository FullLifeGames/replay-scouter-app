<!-- PROTOTYPE: filters on the loaded Games. They never start a new search. `bar` lays them out in one row. -->
<template>
  <details class="tt-filters" :class="{ 'sv-bar': bar }" :open="!phone">
    <summary>Filters<span v-if="scout.refined.value > 0"> ({{ scout.refined.value }})</span></summary>
    <div class="sv-fgrid">
    <div class="tt-field">
      <span class="tt-label">Formats in the results</span>
      <div v-if="formats.length === 0 && scout.loading.value" class="tt-muted tt-small">
        The Formats show once the first Games are read.
      </div>
      <div class="tt-chips">
        <button
          v-for="row in formats.slice(0, bar ? 6 : 12)"
          :key="row.key"
          type="button"
          class="tt-chip text"
          :class="{ on: scout.resultFormats.value.includes(row.key) }"
          @click="toggleFormat(row.key)"
        >
          {{ shortFormat(row.key) }} <span class="tt-muted">{{ row.games }}</span>
        </button>
      </div>
    </div>
    <div class="tt-field">
      <label class="tt-label" for="sv-has">Team has</label>
      <div v-if="scout.has.value.length > 0" class="tt-chips">
        <span v-for="(condition, index) in scout.has.value" :key="index" class="tt-chip">
          <IconRenderer v-if="condition.kind === 'pokemon'" class="tt-pi sv-mini" :name="condition.name" />
          <span class="kind" v-else>{{ condition.kind }}</span>{{ condition.name }}<span v-if="condition.on" class="tt-muted"> on {{ condition.on }}</span>
          <button type="button" @click="scout.has.value = scout.has.value.filter((_, other) => other !== index)">×</button>
        </span>
      </div>
      <input id="sv-has" v-model="hasText" class="tt-text" list="sv-mine" placeholder="Pokémon, e.g. Kingambit" @change="addHas" />
    </div>
    <div class="tt-field">
      <label class="tt-label" for="sv-against">Against a Team with</label>
      <div v-if="scout.against.value.length > 0" class="tt-chips">
        <span v-for="(condition, index) in scout.against.value" :key="index" class="tt-chip">
          <IconRenderer class="tt-pi sv-mini" :name="condition.name" />{{ condition.name }}
          <button type="button" @click="scout.against.value = scout.against.value.filter((_, other) => other !== index)">×</button>
        </span>
      </div>
      <input id="sv-against" v-model="againstText" class="tt-text" list="sv-theirs" placeholder="Pokémon" @change="addAgainst" />
    </div>
    <div class="tt-field">
      <label class="tt-label" for="sv-opponent">Opponent</label>
      <input id="sv-opponent" v-model="scout.opponent.value" class="tt-text" list="sv-opponents" placeholder="Any opponent" />
    </div>
    <div class="tt-field">
      <span class="tt-label">Result</span>
      <div class="tt-seg">
        <button v-for="[value, label] in outcomes" :key="value" type="button" :class="{ on: scout.outcome.value === value }" @click="scout.outcome.value = value">
          {{ label }}
        </button>
      </div>
    </div>
    <div class="tt-field">
      <span class="tt-label">Ended by</span>
      <div class="tt-seg">
        <button v-for="[value, label] in ends" :key="value" type="button" :class="{ on: scout.ended.value === value }" @click="scout.ended.value = value">
          {{ label }}
        </button>
      </div>
    </div>
    <div class="tt-field">
      <span class="tt-label">Ladder</span>
      <div class="tt-seg">
        <button v-for="[value, label] in rateds" :key="value" type="button" :class="{ on: scout.rated.value === value }" @click="scout.rated.value = value">
          {{ label }}
        </button>
      </div>
    </div>
    <button v-if="scout.refined.value > 0" type="button" class="tt-btn link" style="justify-self: start" @click="scout.clearRefinements()">
      Clear filters
    </button>
    </div>
    <datalist id="sv-mine"><option v-for="name in mine" :key="name" :value="name" /></datalist>
    <datalist id="sv-theirs"><option v-for="name in theirs" :key="name" :value="name" /></datalist>
    <datalist id="sv-opponents"><option v-for="row in opponentRows" :key="row.key" :value="row.key" /></datalist>
  </details>
</template>

<script setup lang="ts">
import { formatsOf, opponents, shortFormat } from "../mock";
import type { Ended, MockScout, Outcome, Rated } from "../useMockScout";

const properties = withDefaults(defineProps<{ scout: MockScout; bar?: boolean; stable?: boolean }>(), {
  bar: false,
  stable: false,
});

const phone = window.matchMedia("(max-width: 900px)").matches;

const outcomes: [Outcome, string][] = [["any", "Any"], ["won", "Won"], ["lost", "Lost"]];
const ends: [Ended, string][] = [["any", "Any"], ["faint", "All fainted"], ["forfeit", "Forfeit"], ["timer", "Timer"]];
const rateds: [Rated, string][] = [["any", "Any"], ["rated", "Rated"], ["unrated", "Unrated"]];

const formats = computed(() => {
  const rows = formatsOf(properties.scout.games.value);
  if (!properties.stable) {
    return rows;
  }
  const byKey = new Map(rows.map((row) => [row.key, row]));
  return properties.scout.formatOrder.value.flatMap((format) => byKey.get(format) ?? []);
});
const opponentRows = computed(() => opponents(properties.scout.games.value).slice(0, 200));
const namesOf = (side: "mineRaw" | "theirsRaw") =>
  [...new Set(properties.scout.games.value.flatMap((game) => game[side].team.map((mon) => mon.species)))].sort();
const mine = computed(() => namesOf("mineRaw"));
const theirs = computed(() => namesOf("theirsRaw"));

const toggleFormat = (format: string) => {
  const chosen = properties.scout.resultFormats.value;
  properties.scout.resultFormats.value = chosen.includes(format)
    ? chosen.filter((other) => other !== format)
    : [...chosen, format];
};

const hasText = ref("");
const againstText = ref("");
const addHas = () => {
  if (hasText.value) {
    properties.scout.has.value = [...properties.scout.has.value, { kind: "pokemon", name: hasText.value, exclude: false }];
    hasText.value = "";
  }
};
const addAgainst = () => {
  if (againstText.value) {
    properties.scout.against.value = [...properties.scout.against.value, { kind: "pokemon", name: againstText.value, exclude: false }];
    againstText.value = "";
  }
};
</script>
