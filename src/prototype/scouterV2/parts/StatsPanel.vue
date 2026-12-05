<!-- PROTOTYPE: the Stats tab: the Tournament Teams tables on the searched player's side, plus what the logs add. -->
<template>
  <div class="tt-stack">
    <div class="tt-kpis">
      <div class="tt-card tt-kpi"><span class="tt-label">Games</span><b>{{ summary.games }}</b></div>
      <div class="tt-card tt-kpi">
        <span class="tt-label">Won</span><b>{{ percent(summary.won, summary.won + summary.lost) }}</b>
        <span class="tt-muted tt-small">{{ summary.won }}–{{ summary.lost }}</span>
      </div>
      <div class="tt-card tt-kpi"><span class="tt-label">Turns on average</span><b>{{ summary.averageTurns }}</b></div>
      <div class="tt-card tt-kpi">
        <span class="tt-label">Ended by forfeit</span><b>{{ percent(summary.forfeits, summary.games) }}</b>
      </div>
      <div class="tt-card tt-kpi">
        <span class="tt-label">Tera, turn on average</span><b>{{ summary.teraTurn || "–" }}</b>
      </div>
    </div>
    <div class="tt-seg" role="group" aria-label="Statistics">
      <button
        v-for="[value, label] in kinds"
        :key="value"
        type="button"
        :class="{ on: kind === value }"
        @click="kind = value"
      >
        {{ label }}
      </button>
    </div>
    <StatsTable
      v-if="tableKind"
      :sides="sides"
      :kind="tableKind"
      @require="(conditions) => emit('require', conditions)"
    />
    <UsageOverTime v-else-if="kind === 'time'" :sides="sides" />
    <div v-else class="tt-sheet tt-scroll-x">
      <table class="tt-st">
        <thead>
          <tr>
            <th>{{ extra.title }}</th>
            <th class="num">Games</th>
            <th class="num">Share</th>
            <th class="num">Won</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in extra.rows.slice(0, 60)" :key="row.key">
            <td>
              <IconRenderer v-if="row.icon" class="tt-pi" :name="row.icon" />
              {{ extra.label ? extra.label(row.key) : row.key }}
            </td>
            <td class="num">{{ row.games }}</td>
            <td class="num">
              <span class="tt-bar"><i :style="{ width: `${(row.games / extra.rows[0].games) * 100}%` }" /></span
              >{{ percent(row.games, games.length) }}
            </td>
            <td class="num">
              <span :class="row.won / row.games >= 0.5 ? 'tt-wr good' : 'tt-wr bad'">{{ percent(row.won, row.games) }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Condition } from "@/tournament/filter";
import {
  formatsOf,
  leadPairings,
  opponents,
  percent,
  pokemonWinRates,
  shortFormat,
  summaryOf,
  teraTypes,
  teraUsage,
  type Row,
  type ScoutGame,
} from "../mock";

const properties = defineProps<{ games: ScoutGame[] }>();
const emit = defineEmits<{ require: [conditions: Condition[]] }>();

const kinds: [string, string][] = [
  ["pokemon", "Pokémon"],
  ["winrate", "Win rate by Pokémon"],
  ["leads", "Leads"],
  ["leadpairs", "Lead vs lead"],
  ["items", "Items"],
  ["moves-by-pokemon", "Moves"],
  ["tera", "Tera types"],
  ["terause", "Tera: who, into what"],
  ["combos", "Combos"],
  ["opponents", "Opponents"],
  ["formats", "Formats"],
  ["time", "Over time"],
];
const tableKinds = new Set(["pokemon", "leads", "items", "moves-by-pokemon", "combos"]);

const kind = ref("pokemon");
const sides = computed(() => properties.games.map((game) => game.mine));
const summary = computed(() => summaryOf(properties.games));
const tableKind = computed(() => (tableKinds.has(kind.value) ? kind.value : null));

const extra = computed<{ title: string; rows: Row[]; label?: (key: string) => string }>(() => {
  switch (kind.value) {
    case "winrate":
      return { title: "Pokémon", rows: pokemonWinRates(properties.games) };
    case "leadpairs":
      return { title: "Their lead vs the opponent's", rows: leadPairings(properties.games) };
    case "tera":
      return { title: "Tera type", rows: teraTypes(properties.games) };
    case "terause":
      return { title: "Pokémon → Tera type", rows: teraUsage(properties.games) };
    case "opponents":
      return { title: "Opponent", rows: opponents(properties.games) };
    default:
      return { title: "Format", rows: formatsOf(properties.games), label: shortFormat };
  }
});
</script>
