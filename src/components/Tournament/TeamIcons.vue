<template>
  <span
    class="tt-team"
    :class="{ mirror, nowrap: limit !== undefined, 'has-items': hasItems }"
    :title="team ? undefined : missing"
  >
    <template v-if="team">
      <span
        v-for="(mon, index) in shown"
        :key="index"
        class="tt-pi-wrap"
        :class="{ dimmed: isDimmed(mon.name) }"
        :title="tooltipOf(mon)"
      >
        <IconRenderer
          class="tt-pi"
          :class="highlight?.get(toId(mon.name))"
          :name="mon.name"
          role="img"
          :aria-label="mon.name"
        />
        <ItemRenderer
          v-if="itemOf(mon)"
          class="tt-pi-item"
          :name="itemOf(mon)"
          aria-hidden="true"
        />
      </span>
      <span v-if="hidden > 0" class="tt-more">+{{ hidden }}</span>
    </template>
    <template v-else>
      <span
        v-for="index in 6"
        :key="index"
        class="tt-pi-none"
        aria-hidden="true"
        >?</span
      >
    </template>
  </span>
</template>

<script setup lang="ts">
import {
  alternatives,
  toId,
  type Pokemon,
  type Team,
  type Tera,
} from "@/tournament/model";
import type { Highlight } from "@/tournament/useTournamentView";

const properties = withDefaults(
  defineProps<{
    /** null shows six placeholders. */
    team: Team | null;
    highlight?: Highlight;
    /** Faces the icons to the right, for the left side of a Match: the icons face left, so both Teams face each other. */
    mirror?: boolean;
    /** Shows only this many icons and "+n" for the rest. */
    limit?: number;
    /** The tooltip of the placeholders. */
    missing?: string;
    /** Terastallization performed by this side in this Game, shown in the sprite hover tooltip. */
    tera?: Tera | null;
    /** Pokémon sent into battle; combined with `dimUnbrought`, benches the rest visually. */
    brought?: string[];
    /** Dims Pokémon not in `brought` (for bring-limited formats such as VGC / BSS). */
    dimUnbrought?: boolean;
  }>(),
  {
    highlight: undefined,
    mirror: false,
    limit: undefined,
    missing: "This Team was not scouted",
    tera: null,
    brought: undefined,
    dimUnbrought: false,
  },
);

const shown = computed(() =>
  properties.limit === undefined
    ? (properties.team?.pokemon ?? [])
    : (properties.team?.pokemon.slice(0, properties.limit) ?? []),
);
const hidden = computed(
  () => (properties.team?.pokemon.length ?? 0) - shown.value.length,
);

const itemsOf = (mon: Pokemon) =>
  alternatives(mon.item).filter((item) => toId(item) !== "none");
const itemOf = (mon: Pokemon) => itemsOf(mon)[0] ?? null;
const hasItems = computed(() =>
  shown.value.some((mon) => itemOf(mon) !== null),
);

const broughtIds = computed(
  () => new Set((properties.brought ?? []).map((name) => toId(name))),
);
const teraId = computed(() =>
  properties.tera ? toId(properties.tera.pokemon) : "",
);

const teraTypeOf = (name: string) =>
  properties.tera && teraId.value === toId(name) ? properties.tera.type : null;
const isDimmed = (name: string) =>
  properties.dimUnbrought &&
  broughtIds.value.size > 0 &&
  !broughtIds.value.has(toId(name));

const tooltipOf = (mon: Pokemon) => {
  const items = itemsOf(mon);
  const heading =
    items.length > 0 ? `${mon.name} @ ${items.join(" or ")}` : mon.name;
  const parts = [heading];
  const teraType = teraTypeOf(mon.name);
  if (teraType) {
    parts.push(`Tera ${teraType}`);
  }
  if (isDimmed(mon.name)) {
    parts.push("Not brought");
  }
  return parts.join(" · ");
};
</script>
