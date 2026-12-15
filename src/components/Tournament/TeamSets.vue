<template>
  <div v-if="team" class="tt-sets" :class="{ mirror }">
    <div v-for="(mon, index) in team.pokemon" :key="index" class="tt-set">
      <IconRenderer
        class="tt-pi"
        :class="highlight?.get(toId(mon.name))"
        :name="mon.name"
      />
      <div>
        <b>{{ mon.name }}</b>
        <template v-if="mon.item">
          @
          <ItemRenderer class="it" :name="alternatives(mon.item)[0]" />
          {{ seen(mon.item) }}
        </template>
        <span v-if="mon.ability" class="tt-muted">
          · {{ seen(mon.ability) }}</span
        >
        <template v-if="mon.tera && teraShown">
          {{ " " }}<span class="tt-pill">Tera {{ seen(mon.tera) }}</span>
        </template>
        <template v-if="mon.lead">
          {{ " " }}<span class="tt-pill official">Lead</span>
        </template>
        <div v-if="mon.moves.length > 0 && hasCounts" class="tt-movepills">
          <span
            v-for="move in mon.moves"
            :key="move"
            class="tt-movepill"
            :title="moveCountTitle(mon.name, move)"
          >
            {{ move
            }}<span
              v-if="moveCount(mon.name, move) > 0 && gameCount > 1"
              class="tt-muted"
            >
              {{ moveCount(mon.name, move) }}/{{ gameCount }}</span
            >
          </span>
        </div>
        <div v-else class="mv">
          {{ mon.moves.join(" · ") || "no moves seen" }}
        </div>
      </div>
    </div>
  </div>
  <div v-else class="tt-muted tt-small">This side's Team was not scouted.</div>
</template>

<script setup lang="ts">
import { alternatives, toId, type Team } from "@/tournament/model";
import type { Highlight } from "@/tournament/useTournamentView";
import { allowsTera } from "@/util/formats";

const properties = withDefaults(
  defineProps<{
    team: Team | null;
    highlight?: Highlight;
    /** Faces the icons to the right, for the left side of a Game: the icons face left, so both Teams face each other. */
    mirror?: boolean;
    /** The Format the Team played; a posted Set's Tera type shows only where the Format has Tera. */
    format?: string;
    /** Per-Pokémon move observation counts across a merged Team's Games. */
    moveCounts?: Map<string, Map<string, number>>;
    /** Total Games of the merged Team, for "4/5" badges alongside moves. */
    gameCount?: number;
  }>(),
  {
    highlight: undefined,
    mirror: false,
    format: undefined,
    moveCounts: undefined,
    gameCount: 0,
  },
);

const teraShown = computed(
  () => properties.format === undefined || allowsTera(properties.format),
);
const hasCounts = computed(
  () => (properties.moveCounts?.size ?? 0) > 0 && properties.gameCount > 1,
);

const moveCount = (pokemon: string, move: string) =>
  properties.moveCounts?.get(pokemon)?.get(move) ?? 0;

const moveCountTitle = (pokemon: string, move: string) => {
  const seenCount = moveCount(pokemon, move);
  return seenCount > 0 && properties.gameCount > 1
    ? `Seen in ${seenCount} of ${properties.gameCount} Games`
    : undefined;
};

/** "Leftovers or Black Sludge" when the scouter saw both in different Games. */
const seen = (value: string) => alternatives(value).join(" or ");
</script>
