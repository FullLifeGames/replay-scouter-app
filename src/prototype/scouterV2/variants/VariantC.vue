<!-- PROTOTYPE, mockup C: a player profile. What someone plays, at a glance, before the lists. -->
<template>
  <div>
    <div style="margin-bottom: 14px"><ScoutSearch :scout="scout" /></div>
    <template v-if="scout.searched.value">
      <ProfileCard :scout="scout" />
      <div class="tt-line" style="margin: 14px 0 6px">
        <span v-if="scout.refined.value > 0" class="tt-small">
          Filtered: {{ scout.shown.value.length }} of {{ scout.games.value.length }} Games
          <button type="button" class="tt-btn link" @click="scout.clearRefinements()">Clear</button>
        </span>
        <details class="sv-more">
          <summary class="tt-btn">More filters</summary>
          <div class="tt-card" style="padding: 12px; margin-top: 6px"><ScoutFilters :scout="scout" bar /></div>
        </details>
      </div>
      <ScoutResults :scout="scout" hide-head />
    </template>
  </div>
</template>

<script setup lang="ts">
import ProfileCard from "../parts/ProfileCard.vue";
import ScoutFilters from "../parts/ScoutFilters.vue";
import ScoutResults from "../parts/ScoutResults.vue";
import ScoutSearch from "../parts/ScoutSearch.vue";
import { useMockScout } from "../useMockScout";

const scout = useMockScout("soulwind");
onMounted(() => scout.scout());
</script>
