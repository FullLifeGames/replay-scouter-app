<template>
  <div class="tt-kpis">
    <div class="tt-card tt-kpi">
      <span class="tt-label">Games</span><b>{{ formatCount(summary.games) }}</b>
    </div>
    <div v-if="named" class="tt-card tt-kpi">
      <span class="tt-label">Won</span
      ><b>{{ percent(summary.won, summary.won + summary.lost) }}</b>
      <span class="tt-muted tt-small"
        >{{ summary.won }}–{{ summary.lost }}</span
      >
    </div>
    <div class="tt-card tt-kpi">
      <span class="tt-label">Turns on average</span
      ><b>{{ summary.averageTurns || "–" }}</b>
    </div>
    <div class="tt-card tt-kpi">
      <span class="tt-label">Ended by forfeit</span
      ><b>{{ percent(summary.forfeits, summary.games) }}</b>
    </div>
    <div v-if="tera" class="tt-card tt-kpi">
      <span class="tt-label">Tera, turn on average</span
      ><b>{{ summary.teraTurn || "–" }}</b>
    </div>
  </div>
</template>

<script setup lang="ts">
import { hasNames, hasTera, summaryOf, type ScoutedGame } from "@/scout/games";
import { formatCount } from "@/tournament/model";
import { percent } from "./percent";

const properties = defineProps<{ games: ScoutedGame[] }>();

const summary = computed(() => summaryOf(properties.games));
const tera = computed(() => hasTera(properties.games));
const named = computed(() => hasNames(properties.games));
</script>
