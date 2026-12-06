<template>
  <div>
    <p class="small text-end mb-2">
      <a :href="newScouter" @click.prevent="tryNew">Try the new Scouter</a>:
      both Teams of each Game, how it went, and results while they load.
    </p>
    <b-collapse id="collapse-search" v-model="showSearch">
      <ScouterSearchMask @scouting="scouting" />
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
import { rememberViewChoice } from "@/scout/search";

const router = useRouter();
const route = useRoute();

// the new Scouter opens the same search: it reads the Classic view's link parameters
const newScouter = computed(
  () => router.resolve({ path: "/replayScouter", query: route.query }).href,
);
const tryNew = () => {
  rememberViewChoice("new");
  void router.push({ path: "/replayScouter", query: route.query });
};

const scoutingResult = ref(null as ApiScoutingResult | null);

const showSearch = ref(true);

const scouting = (scoutingResultParameter: ApiScoutingResult | null) => {
  scoutingResult.value = scoutingResultParameter;
};

const switchSearch = () => {
  showSearch.value = !showSearch.value;
};
</script>
