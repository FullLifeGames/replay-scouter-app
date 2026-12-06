<!-- PROTOTYPE: the page before the first search (mockup E): every option a search can start with, laid out,
     so nobody has to know the chip syntax; recent searches below. -->
<template>
  <div class="sv-start">
    <div>
      <h2>Scout a player's teams</h2>
      <p class="tt-muted">
        Reads public replays straight from Showdown, newest first: the teams brought, what each Pokémon showed,
        how the Games went. Private replays work with their full link.
      </p>
    </div>
    <ScoutSearch :scout="scout" big placeholder="Showdown names, e.g. soulwind (Enter adds one)" />
    <div class="sv-startgrid">
      <div class="tt-field sv-wide">
        <span class="tt-label">Formats</span>
        <div class="tt-chips">
          <button
            v-for="format in common"
            :key="format.id"
            type="button"
            class="tt-chip text"
            :class="{ on: scout.formats.value.includes(format.id) }"
            @click="toggleFormat(format.id)"
          >
            {{ format.short }}
          </button>
          <span class="tt-muted tt-small">or type any Format in the search box</span>
        </div>
      </div>
      <div class="tt-field">
        <label class="tt-label" for="sv-start-opponent">Against</label>
        <input id="sv-start-opponent" v-model="scout.opponent.value" class="tt-text" placeholder="An opponent's name (optional)" />
      </div>
      <div class="tt-field">
        <span class="tt-label">Played between</span>
        <div class="sv-dates">
          <input v-model="scout.since.value" class="tt-text" type="date" aria-label="From" />
          <span class="tt-muted">and</span>
          <input v-model="scout.until.value" class="tt-text" type="date" aria-label="To" />
        </div>
      </div>
      <div class="tt-field">
        <span class="tt-label">Ladder</span>
        <div class="tt-seg">
          <button type="button" :class="{ on: scout.rated.value === 'any' }" @click="scout.rated.value = 'any'">All Games</button>
          <button type="button" :class="{ on: scout.rated.value === 'rated' }" @click="scout.rated.value = 'rated'">Rated only</button>
        </div>
      </div>
      <div class="tt-field sv-wide">
        <label class="tt-label" for="sv-start-replays">Or these replays</label>
        <textarea
          id="sv-start-replays"
          v-model="replays"
          rows="2"
          placeholder="Paste replay links, one per line (private replays with their password)"
        />
      </div>
    </div>
    <div>
      <div class="tt-label" style="margin: 6px 0 8px">Recent searches</div>
      <div class="sv-recent">
        <button
          v-for="recent in recents"
          :key="recent.label"
          type="button"
          class="tt-card sv-recentcard"
          @click="example(recent.names, recent.formats)"
        >
          <b>{{ recent.label }}</b>
          <TeamIcons :team="recent.team" />
          <span class="tt-muted tt-small">{{ recent.note }}</span>
        </button>
      </div>
    </div>
    <p class="tt-muted tt-small">
      Looking for the old page? <a href="#" @click.prevent>Classic view</a>. Tournament Games are on
      <a href="#" @click.prevent>Tournament Teams</a>.
    </p>
  </div>
</template>

<script setup lang="ts">
import formats from "virtual:formats";
import { scouted, shortFormat, teamsOf, formatNames } from "../mock";
import type { MockScout } from "../useMockScout";
import ScoutSearch from "./ScoutSearch.vue";

const properties = defineProps<{ scout: MockScout }>();

const wanted = [
  "gen9ou", "gen9ubers", "gen9uu", "gen9ru", "gen9nu", "gen9pu", "gen9doublesou", "gen9nationaldex",
  "gen8ou", "gen7ou", "gen6ou", "gen5ou", "gen4ou", "gen3ou", "gen2ou", "gen1ou",
];
for (const format of formats) {
  if (wanted.includes(format.id) && !formatNames.has(format.id)) {
    formatNames.set(format.id, format.name);
  }
}
const common = wanted.filter((id) => formatNames.has(id)).map((id) => ({ id, short: shortFormat(id) }));

const toggleFormat = (format: string) => {
  const chosen = properties.scout.formats.value;
  properties.scout.formats.value = chosen.includes(format)
    ? chosen.filter((other) => other !== format)
    : [...chosen, format];
};

const replays = ref("");
watch(replays, (text) => {
  properties.scout.links.value = (text.match(/replay\.pokemonshowdown\.com\/[\w-]+/g) ?? []).map(
    (link) => link.split("/").pop() ?? link,
  );
});

const example = (names: string[], chosen: string[]) => {
  properties.scout.names.value = names;
  properties.scout.formats.value = chosen;
  properties.scout.scout();
};

const topTeam = (name: string, format?: string) =>
  teamsOf((scouted[name] ?? []).filter((game) => !format || game.raw.formatid === format))[0]?.team ?? null;

const recents = [
  { label: "soulwind · Gen 9 OU", names: ["soulwind"], formats: ["gen9ou"], team: topTeam("soulwind", "gen9ou"), note: "2 hours ago · 80 Games" },
  { label: "starmaster", names: ["starmaster"], formats: [], team: topTeam("starmaster"), note: "yesterday · 200 Games" },
  { label: "soulwind", names: ["soulwind"], formats: [], team: topTeam("soulwind"), note: "3 days ago · 400 Games" },
];
</script>
