<!-- PROTOTYPE, mockup B: search first. A landing page with recent searches; after Scout the results take the
     whole width, with the filters in one row above them. -->
<template>
  <div>
    <div v-if="!scout.searched.value" class="sv-landing">
      <h2>Scout a player's teams</h2>
      <p class="tt-muted">
        Reads their public replays straight from Showdown, newest first: the teams they brought, what each
        Pokémon showed, how the Games went.
      </p>
      <ScoutSearch :scout="scout" big />
      <div class="tt-line tt-small">
        <span class="tt-muted">Try:</span>
        <button type="button" class="tt-chip text" @click="example(['soulwind'], [])">soulwind</button>
        <button type="button" class="tt-chip text" @click="example(['soulwind'], ['gen9ou'])">soulwind · Gen 9 OU</button>
        <button type="button" class="tt-chip text" @click="example(['starmaster'], [])">starmaster</button>
      </div>
      <div>
        <div class="tt-label" style="margin: 18px 0 8px">Recent searches</div>
        <div class="sv-recent">
          <button v-for="recent in recents" :key="recent.label" type="button" class="tt-card sv-recentcard" @click="example(recent.names, recent.formats)">
            <b>{{ recent.label }}</b>
            <TeamIcons :team="recent.team" />
            <span class="tt-muted tt-small">{{ recent.note }}</span>
          </button>
        </div>
      </div>
      <p class="tt-muted tt-small" style="margin-top: 18px">
        Looking for the old page? <a href="#" @click.prevent>Classic view</a>. Tournament Games are on
        <a href="#" @click.prevent>Tournament Teams</a>.
      </p>
    </div>
    <template v-else>
      <div class="sv-top">
        <ScoutSearch :scout="scout" />
        <ScoutFilters :scout="scout" bar />
      </div>
      <ScoutResults :scout="scout" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { scouted, teamsOf } from "../mock";
import ScoutFilters from "../parts/ScoutFilters.vue";
import ScoutResults from "../parts/ScoutResults.vue";
import ScoutSearch from "../parts/ScoutSearch.vue";
import { useMockScout } from "../useMockScout";

const scout = useMockScout();

const example = (names: string[], formats: string[]) => {
  scout.names.value = names;
  scout.formats.value = formats;
  scout.scout();
};

const topTeam = (name: string, format?: string) =>
  teamsOf((scouted[name] ?? []).filter((game) => !format || game.raw.formatid === format))[0]?.team ?? null;

const recents = [
  { label: "soulwind · Gen 9 OU", names: ["soulwind"], formats: ["gen9ou"], team: topTeam("soulwind", "gen9ou"), note: "2 hours ago · 80 Games" },
  { label: "starmaster", names: ["starmaster"], formats: [], team: topTeam("starmaster"), note: "yesterday · 200 Games" },
  { label: "soulwind", names: ["soulwind"], formats: [], team: topTeam("soulwind"), note: "3 days ago · 400 Games" },
];
</script>
