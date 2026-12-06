<!-- PROTOTYPE, mockup E: the combination. A's layout, the fuller start page, Formats that keep their place,
     C's profile as a Profile tab, and "brought more than once" on the Teams tab. -->
<template>
  <div>
    <ScoutStart v-if="!scout.searched.value" :scout="scout" />
    <template v-else>
      <div style="margin-bottom: 16px"><ScoutSearch :scout="scout" /></div>
      <div class="tt-layout">
        <aside><ScoutFilters :scout="scout" stable /></aside>
        <ScoutResults :scout="scout" with-profile />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import ScoutFilters from "../parts/ScoutFilters.vue";
import ScoutResults from "../parts/ScoutResults.vue";
import ScoutSearch from "../parts/ScoutSearch.vue";
import ScoutStart from "../parts/ScoutStart.vue";
import { useMockScout } from "../useMockScout";

const scout = useMockScout("soulwind");
</script>
