<template>
  <details class="tt-filters" :open="wide || expanded" @toggle="onToggle">
    <summary>Filters ({{ scout.refinements.value }} set)</summary>
    <div class="sv-fgrid">
      <div class="tt-field">
        <label class="tt-label" for="sv-quick">Quick filter</label>
        <input
          id="sv-quick"
          class="tt-text"
          :value="quickText"
          placeholder="kingambit, vs tusk, -stall…"
          autocomplete="off"
          @input="onQuickInput"
        />
      </div>

      <div class="tt-field">
        <div class="tt-line" style="justify-content: space-between">
          <span class="tt-label">Formats in the results</span>
          <span
            v-if="formatRows.length > 0"
            class="tt-muted tt-small tt-clickhint"
            >{{ leaveOutHint }}</span
          >
        </div>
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
            :class="{
              on: refine.formats.includes(row.id),
              neg: refine.formats.includes(`-${row.id}`),
            }"
            :aria-pressed="
              refine.formats.includes(row.id)
                ? 'true'
                : refine.formats.includes(`-${row.id}`)
                  ? 'mixed'
                  : 'false'
            "
            :title="`${scout.formatName(row.id)} · ${leaveOutKey}+click: the Games without`"
            @click="
              scout.refine({
                formats: toggledFormat(
                  refine.formats,
                  row.id,
                  leavesOut($event),
                ),
              })
            "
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
            :class="{ on: playerActive(name) }"
            :aria-pressed="playerActive(name)"
            @click="togglePlayer(name)"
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
        <div v-if="refine.opponents.length > 0" class="tt-chips">
          <span
            v-for="entry in refine.opponents"
            :key="entry"
            class="tt-chip text"
            :class="entry.startsWith('-') ? 'neg' : 'on'"
          >
            <button
              type="button"
              class="name"
              title="Keep or leave out the Games against them"
              @click="flipOpponent(entry)"
            >
              {{ entry.replace(/^-/, "") }}
            </button>
            <button
              type="button"
              :aria-label="`Remove opponent ${entry.replace(/^-/, '')}`"
              @click="removeOpponent(entry)"
            >
              ×
            </button>
          </span>
        </div>
        <SuggestInput
          id="sv-opponent"
          placeholder="Any opponent (- leaves out)"
          :options="opponentOptions"
          @pick="
            (suggestion, exclude) => addOpponent(suggestion.value, exclude)
          "
        />
      </div>

      <div v-if="hasBothSources" class="tt-field">
        <span class="tt-label">Server</span>
        <div class="tt-seg">
          <button
            v-for="[value, label] in sources"
            :key="value"
            type="button"
            :class="{ on: refine.source === value }"
            @click="scout.refine({ source: value })"
          >
            {{ label }}
          </button>
        </div>
      </div>

      <div v-if="hasRatedGames" class="tt-field">
        <span class="tt-label">Minimum ELO</span>
        <div class="tt-chips">
          <button
            v-for="stop in ratingStops"
            :key="stop"
            type="button"
            class="tt-chip text"
            :class="{ on: refine.minRating === stop }"
            :aria-pressed="refine.minRating === stop"
            @click="scout.refine({ minRating: stop })"
          >
            {{ stop === 0 ? "Any" : `${stop}+` }}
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
import { isSmogTours, opponentsOf } from "@/scout/games";
import {
  toggledFormat,
  withOpponent,
  type Rated,
  type ReplaySource,
} from "@/scout/search";
import type { ScoutView } from "@/scout/useScout";
import type { Outcome } from "@/tournament/filter";
import { formatCount, toId } from "@/tournament/model";
import type { Suggestion } from "@/tournament/suggestions";
import { leaveOutHint, leaveOutKey, leavesOut } from "@/util/leaveOut";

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

const quickText = ref(refine.value.text);
let quickTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => refine.value.text,
  (value) => {
    if (value !== quickText.value.trim()) {
      quickText.value = value;
    }
  },
);
const onQuickInput = (event: Event) => {
  quickText.value = (event.target as HTMLInputElement).value;
  clearTimeout(quickTimer);
  quickTimer = setTimeout(() => {
    properties.scout.refine({ text: quickText.value.trim() });
  }, 180);
};

onBeforeUnmount(() => {
  clearTimeout(quickTimer);
});

const addOpponent = (name: string, exclude: boolean) =>
  properties.scout.refine({
    opponents: withOpponent(refine.value.opponents, name, exclude),
  });
const removeOpponent = (entry: string) =>
  properties.scout.refine({
    opponents: refine.value.opponents.filter((other) => other !== entry),
  });
const flipOpponent = (entry: string) =>
  addOpponent(entry.replace(/^-/, ""), !entry.startsWith("-"));

const outcomes: [Outcome, string][] = [
  ["any", "Won or lost"],
  ["won", "Won"],
  ["lost", "Lost"],
];
const rateds: [Rated, string][] = [
  ["any", "Any"],
  ["rated", "Rated"],
  ["unrated", "Unrated"],
];
const sources: [ReplaySource, string][] = [
  ["any", "All"],
  ["smogtours", "SmogTours"],
  ["ladder", "Showdown"],
];
const ratingStops = [0, 1400, 1600, 1800];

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

const hasRatedGames = computed(() =>
  properties.scout.loaded.value.some((scouted) => scouted.game.rating > 0),
);

const hasBothSources = computed(() => {
  let tour = false;
  let regular = false;
  for (const scouted of properties.scout.loaded.value) {
    if (isSmogTours(scouted.game.id)) {
      tour = true;
    } else {
      regular = true;
    }
    if (tour && regular) {
      return true;
    }
  }
  return false;
});

const opponents = computed(() => opponentsOf(properties.scout.loaded.value));

const opponentOptions = (text: string): Suggestion[] => {
  const trimmed = text.trim();
  const wanted = toId(trimmed);
  const chosen = new Set(
    refine.value.opponents.map((entry) => toId(entry.replace(/^-/, ""))),
  );
  const matched = opponents.value
    .filter(
      (row) =>
        !chosen.has(toId(row.key)) &&
        (wanted === "" || toId(row.key).includes(wanted)),
    )
    .slice(0, 20)
    .map(
      (row): Suggestion => ({
        kind: "player",
        value: row.key,
        label: row.key,
        detail:
          row.decided > 0 ? `${row.won}–${row.decided - row.won}` : undefined,
        count: row.games,
      }),
    );
  const hasExact = matched.some((entry) => toId(entry.value) === wanted);
  if (wanted !== "" && !chosen.has(wanted) && !hasExact) {
    matched.push({
      kind: "player",
      value: trimmed,
      label: `Any opponent matching "${trimmed}"`,
      detail: "partial name",
    });
  }
  return matched;
};

const playerActive = (name: string) =>
  refine.value.players.some((other) => toId(other) === toId(name));

const togglePlayer = (name: string) => {
  const id = toId(name);
  const chosen = refine.value.players;
  properties.scout.refine({
    players: chosen.some((other) => toId(other) === id)
      ? chosen.filter((other) => toId(other) !== id)
      : [...chosen, name],
  });
};
</script>
