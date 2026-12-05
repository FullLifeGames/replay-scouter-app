<!-- PROTOTYPE, mockup A: the Tournament Teams page as it is, with a Scout search on top. -->
<template>
  <div>
    <div style="margin-bottom: 16px"><ScoutSearch :scout="scout" /></div>
    <div v-if="!scout.searched.value" class="tt-note">Type a Showdown name and press Scout.</div>
    <div v-else class="tt-layout">
      <aside><ScoutFilters :scout="scout" /></aside>
      <ScoutResults :scout="scout" />
    </div>
  </div>
</template>

<script setup lang="ts">
import ScoutFilters from "../parts/ScoutFilters.vue";
import ScoutResults from "../parts/ScoutResults.vue";
import ScoutSearch from "../parts/ScoutSearch.vue";
import { useMockScout } from "../useMockScout";

const scout = useMockScout("soulwind");
onMounted(() => scout.scout());
</script>
