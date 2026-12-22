<template>
  <div>
    <p class="small text-end mb-2">
      <RouterLink to="/tournamentTeams">Try the new Tournament Teams</RouterLink
      >: both sides of every Match, instant filters, Stats, and shareable links.
    </p>
    <b-collapse id="collapse-search" v-model="showSearch">
      <TournamentSearchMask @scouting="scouting" />
      <hr />
    </b-collapse>
    <RepresentationsRenderer
      :scouting-result="scoutingResult"
      @switch-search="switchSearch"
    />
  </div>
</template>

<script setup lang="ts">
import type { ApiScoutingResult } from "@/api";

const scoutingResult = ref(null as ApiScoutingResult | null);

const showSearch = ref(true);

const scouting = (scoutingResultParameter: ApiScoutingResult) => {
  scoutingResult.value = scoutingResultParameter;
};

const switchSearch = () => {
  showSearch.value = !showSearch.value;
};
</script>
