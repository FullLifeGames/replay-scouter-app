<template>
  <div v-if="details" class="tt-gdetails tt-small">
    <div class="tt-line" style="gap: 4px 12px">
      <span
        >{{ details.turns }} {{ details.turns === 1 ? "turn" : "turns" }}</span
      >
      <span :class="{ 'tt-flag': details.end !== 'faint' }">{{
        endLabels[details.end]
      }}</span>
      <span
        v-if="!details.teamPreview"
        title="No Team Preview: the lead is part of the Team"
        >no Team Preview</span
      >
      <span v-for="side in ordered" :key="side.alt">
        <template v-if="side.details?.leads.length">
          <b>{{ side.alt || "?" }}</b> led
          {{ side.details.leads.join(" + ") }}
        </template>
      </span>
    </div>
    <div v-if="teras.length > 0" class="tt-line" style="gap: 4px 12px">
      <span v-for="tera in teras" :key="tera.who" class="tt-tera">
        <IconRenderer class="tt-pi tt-mini" :name="tera.pokemon" />
        {{ tera.pokemon }} → {{ tera.type }}, turn {{ tera.turn }}
        <span class="tt-muted">({{ tera.who }})</span>
      </span>
    </div>
    <div v-if="details.faints.length > 0">
      <span class="tt-muted">Fainted, in order: </span>
      <span class="tt-faints">
        <span
          v-for="(faint, index) in details.faints"
          :key="index"
          :class="game.sides[faint.side] === left ? 'left' : 'right'"
          :title="`${faint.pokemon} (${game.sides[faint.side].alt}), turn ${faint.turn}`"
        >
          <IconRenderer class="tt-pi tt-mini" :name="faint.pokemon" />T{{
            faint.turn
          }}
        </span>
      </span>
    </div>
  </div>
  <div v-else-if="unread" class="tt-muted tt-small">
    Details not read yet: the collector reads this replay again in one of the
    next nights.
  </div>
</template>

<script setup lang="ts">
import { endLabels, type Game, type GameSide } from "@/tournament/model";

/** How a Game went, as its log showed it: turns, the end, the leads, Terastallization and the faints. */
const properties = withDefaults(
  defineProps<{
    game: Game;
    /** The side shown on the left; its faints are marked as such. */
    left: GameSide;
    /** Says so when the Game has no details yet. */
    unread?: boolean;
  }>(),
  { unread: false },
);

const details = computed(() => properties.game.details ?? null);
const ordered = computed(() => [properties.left, properties.left.opponent]);
const teras = computed(() =>
  ordered.value.flatMap((side) =>
    side.details?.tera ? [{ who: side.alt || "?", ...side.details.tera }] : [],
  ),
);
</script>
