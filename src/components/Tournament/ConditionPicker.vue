<template>
  <div class="tt-field">
    <label class="tt-label" :for="id"
      ><span class="tt-sw" :class="which" aria-hidden="true" />{{
        label
      }}</label
    >
    <template v-for="(group, groupIndex) in groups" :key="groupIndex">
      <div v-if="groupIndex > 0" class="tt-small tt-muted">or a Team with</div>
      <div class="tt-chips">
        <span
          v-for="(condition, index) in group"
          :key="conditionText(condition)"
          class="tt-chip"
          :class="{ neg: condition.exclude, text: !hasIcon(condition) }"
        >
          <IconRenderer v-if="hasIcon(condition)" :name="condition.name" />
          <span v-if="condition.kind !== 'pokemon'" class="kind">{{
            kindLabels[condition.kind]
          }}</span>
          <button
            type="button"
            class="name"
            title="Include or exclude"
            @click="toggle(groupIndex, index)"
          >
            {{ condition.name
            }}<template v-if="condition.on"> on {{ condition.on }}</template>
          </button>
          <button
            type="button"
            :aria-label="`Remove ${condition.name}`"
            @click="remove(groupIndex, index)"
          >
            ×
          </button>
        </span>
      </div>
    </template>
    <div v-if="alternative" class="tt-small tt-muted">or a Team with</div>
    <SuggestInput
      :id="id"
      placeholder="Pokémon, move, item, ability… (- leaves out)"
      :options="options"
      @pick="add"
    />
    <div v-if="groups.length > 0" class="tt-small">
      <button
        v-if="!alternative"
        type="button"
        class="tt-btn link"
        title="Also find Teams that have something else instead"
        @click="alternative = true"
      >
        or…
      </button>
      <button
        v-else
        type="button"
        class="tt-btn link"
        @click="alternative = false"
      >
        no alternative
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  conditionText,
  kindLabels,
  pokemonOf,
  withCondition,
  withoutCondition,
  withToggledCondition,
  type Condition,
  type Conditions,
} from "@/tournament/filter";
import {
  conditionOf,
  conditionSuggestions,
  type Suggestion,
} from "@/tournament/suggestions";
import type { Carrier, Vocabulary } from "@/tournament/statistics";

const properties = defineProps<{
  id: string;
  label: string;
  /** The Team the search is about, or the Team on the other side: it colours the label. */
  which: "has" | "against";
  /** The Conditions so far: a Team meets one of the groups. */
  groups: Conditions;
  /** What the loaded Teams hold, to suggest from. */
  vocabulary: Vocabulary;
  /** What the loaded Teams carried on these Pokémon. */
  carriersOf: (pokemon: string[]) => Carrier[];
}>();

const emit = defineEmits<{ update: [groups: Conditions] }>();

/** The next pick starts an alternative instead of joining the last group. */
const alternative = ref(false);

const hasIcon = (condition: Condition) =>
  condition.kind === "pokemon" || condition.kind === "lead";

/** The group the next pick joins; one past the last group starts an alternative. */
const target = computed(() =>
  alternative.value
    ? properties.groups.length
    : Math.max(properties.groups.length - 1, 0),
);

// what the Pokémon of that group carried is offered tied to them: "Stealth Rock on Garchomp"
const options = (text: string) =>
  conditionSuggestions(
    properties.vocabulary,
    text,
    properties.carriersOf(pokemonOf(properties.groups[target.value] ?? [])),
  );

const add = (suggestion: Suggestion, exclude: boolean) => {
  const group = target.value;
  alternative.value = false;
  emit(
    "update",
    withCondition(properties.groups, group, conditionOf(suggestion, exclude)),
  );
};

const toggle = (group: number, index: number) =>
  emit("update", withToggledCondition(properties.groups, group, index));

const remove = (group: number, index: number) =>
  emit("update", withoutCondition(properties.groups, group, index));
</script>
