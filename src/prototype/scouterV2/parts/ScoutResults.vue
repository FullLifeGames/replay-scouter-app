<!-- PROTOTYPE: the result area: counts, the paging note, the tabs Games / Teams / Stats. -->
<template>
  <section style="min-width: 0">
    <div v-if="!hideHead" class="tt-rhead">
      <h2>{{ title }}</h2>
      <span class="tt-muted">
        {{ scout.shown.value.length }} {{ scout.shown.value.length === 1 ? "Game" : "Games" }}
        <template v-if="scout.refined.value > 0"> of {{ scout.games.value.length }} loaded</template>
        · {{ scout.teams.value.length }} Teams
      </span>
      <span class="tt-muted tt-small" style="margin-left: auto">
        <a href="#" @click.prevent>Classic view</a> ·
        <a href="#" @click.prevent>Tournament Games of {{ title }} ↗</a>
      </span>
    </div>
    <div class="tt-tabs" role="tablist">
      <button
        v-for="[tab, label] in tabs"
        :key="tab"
        type="button"
        role="tab"
        :aria-selected="scout.tab.value === tab"
        :class="{ on: scout.tab.value === tab }"
        @click="scout.tab.value = tab"
      >
        {{ label }}
      </button>
    </div>
    <div v-if="scout.games.value.length > 0" class="tt-note" style="margin-bottom: 10px">
      The newest {{ scout.games.value.length }} Games<template v-if="oldest"> (back to {{ oldest }})</template>.
      <template v-if="scout.older.value > 0 && !scout.loading.value">
        <button type="button" class="tt-btn link" @click="scout.loadOlder()">Load {{ Math.min(scout.pageSize, scout.older.value) }} older</button>
        ·
        <button type="button" class="tt-btn link" @click="scout.loadAll()">Load all ({{ scout.older.value }} more)</button>
      </template>
      <template v-else-if="!scout.loading.value"> That is all of them.</template>
    </div>
    <div v-if="scout.tab.value === 'games'" class="tt-mlist">
      <GameCard
        v-for="game in scout.shown.value.slice(0, limit)"
        :key="game.raw.id"
        :game="game"
        :highlight="highlight"
      />
      <div v-if="scout.shown.value.length === 0 && !scout.loading.value" class="tt-note">No Games in this search.</div>
      <button v-if="scout.shown.value.length > limit" type="button" class="tt-btn" @click="limit += 50">
        Show {{ Math.min(50, scout.shown.value.length - limit) }} more Games
      </button>
    </div>
    <TeamList v-else-if="scout.tab.value === 'teams'" :teams="scout.teams.value" :highlight="highlight" />
    <ProfileCard v-else-if="scout.tab.value === 'profile'" :scout="scout" />
    <StatsPanel v-else :games="scout.shown.value" @require="scout.require" />
  </section>
</template>

<script setup lang="ts">
import { toId } from "@/tournament/model";
import type { Highlight } from "@/tournament/useTournamentView";
import { dateOf } from "../mock";
import type { MockScout, Tab } from "../useMockScout";
import GameCard from "./GameCard.vue";
import ProfileCard from "./ProfileCard.vue";
import StatsPanel from "./StatsPanel.vue";
import TeamList from "./TeamList.vue";

const properties = withDefaults(defineProps<{ scout: MockScout; hideHead?: boolean; withProfile?: boolean }>(), {
  hideHead: false,
  withProfile: false,
});

const tabs = computed<[Tab, string][]>(() => [
  ["games", "Games"],
  ["teams", "Teams"],
  ["stats", "Stats"],
  ...(properties.withProfile && properties.scout.searched.value?.names.length === 1
    ? ([["profile", "Profile"]] as [Tab, string][])
    : []),
]);
const limit = ref(50);

const title = computed(() => properties.scout.searched.value?.names.join(" + ") || "Scouted Games");
const oldest = computed(() => {
  const games = properties.scout.games.value;
  return games.length > 0 ? dateOf(games[games.length - 1].raw.uploadtime) : "";
});
const highlight = computed<Highlight>(() => {
  const marks: Highlight = new Map();
  for (const condition of properties.scout.has.value) {
    marks.set(toId(condition.on ?? condition.name), "has");
  }
  for (const condition of properties.scout.against.value) {
    marks.set(toId(condition.name), "against");
  }
  return marks;
});
</script>
