<!-- PROTOTYPE: the searched player's Teams, grouped by their six Pokémon (and the lead, without Team Preview). -->
<template>
  <div class="tt-stack" style="gap: 8px">
    <div class="tt-line">
      <label class="tt-small sv-switchline">
        <input v-model="repeated" type="checkbox" /> Only Teams brought more than once
        <span class="tt-muted">({{ properties.teams.filter((use) => use.games.length > 1).length }})</span>
      </label>
      <span class="tt-muted tt-small">
        {{ teams.length }} {{ teams.length === 1 ? "Team" : "Teams" }} in {{ gameCount }} Games. The same six Pokémon are one
        Team; in Games without Team Preview (Gen 1–4) the lead is part of it.
      </span>
    </div>
    <div v-if="teams.length === 0" class="tt-note">No Teams in this search.</div>
    <div
      v-for="use in teams.slice(0, limit)"
      :key="use.key"
      class="tt-teamrow"
      :class="{ open: opened.has(use.key) }"
    >
      <div class="tt-teamhead" role="button" tabindex="0" @click="toggle(use.key)" @keydown.enter="toggle(use.key)">
        <TeamIcons :team="use.team" :highlight="highlight" />
        <span class="tt-small">
          <b>{{ use.games.length }}</b> {{ use.games.length === 1 ? "Game" : "Games" }} ·
          <span :class="use.won >= use.lost ? 'tt-wr good' : 'tt-wr bad'">{{ use.won }}–{{ use.lost }}</span>
          <span class="tt-muted"> · {{ use.formats.map(shortFormat).join(", ") }} · last {{ dateOf(use.games[0].raw.uploadtime) }}</span>
        </span>
        <span v-if="use.byLead" class="tt-pill" title="No Team Preview: this lead is part of the Team">by lead</span>
        <span v-if="use.leads[0]" class="tt-muted tt-small">led {{ use.leads[0][0] }} ({{ use.leads[0][1] }}/{{ use.games.length }})</span>
        <span v-if="use.teras[0]" class="tt-muted tt-small">Tera {{ use.teras[0][0] }} ({{ use.teras[0][1] }})</span>
      </div>
      <div v-if="opened.has(use.key)" class="tt-teambody">
        <div class="tt-two">
          <div>
            <div class="tt-label">Sets</div>
            <TeamSets :team="use.team" :highlight="highlight" />
          </div>
          <div class="tt-stack" style="gap: 10px">
            <div v-if="use.leads.length > 0">
              <div class="tt-label">Leads</div>
              <div class="tt-kv">
                <div v-for="[name, count] in use.leads" :key="name">
                  <span>{{ name }}</span><span class="tt-muted">{{ count }} of {{ use.games.length }}</span>
                </div>
              </div>
            </div>
            <div v-if="use.teras.length > 0">
              <div class="tt-label">Tera</div>
              <div class="tt-kv">
                <div v-for="[name, count] in use.teras" :key="name">
                  <span>{{ name }}</span><span class="tt-muted">{{ count }} of {{ use.games.length }}</span>
                </div>
              </div>
            </div>
            <div>
              <div class="tt-label">Games</div>
              <div class="tt-replays">
                <div v-for="game in use.games" :key="game.raw.id">
                  <b :class="{ 'tt-wr good': game.result === 'won' }">{{ game.result === "won" ? "W" : game.result === "lost" ? "L" : "T" }}</b>
                  vs {{ game.theirs.alt }}
                  <span class="tt-muted">· {{ dateOf(game.raw.uploadtime) }} · {{ game.raw.turns }} turns · {{ endLabel[game.raw.end] }}</span>
                  <a :href="replayUrl(game.raw.id)" target="_blank" rel="noopener">Replay ↗</a>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="tt-line"><button type="button" class="tt-btn">Copy as text</button><button type="button" class="tt-btn">Fill Build</button></div>
      </div>
    </div>
    <button v-if="teams.length > limit" type="button" class="tt-btn" @click="limit += 30">
      Show {{ Math.min(30, teams.length - limit) }} more Teams
    </button>
  </div>
</template>

<script setup lang="ts">
import { replayUrl } from "@/tournament/model";
import type { Highlight } from "@/tournament/useTournamentView";
import { dateOf, endLabel, shortFormat, type TeamUse } from "../mock";

const properties = defineProps<{ teams: TeamUse[]; highlight?: Highlight }>();

const repeated = ref(false);
const teams = computed(() => (repeated.value ? properties.teams.filter((use) => use.games.length > 1) : properties.teams));

const limit = ref(30);
const opened = ref(new Set<string>());
const toggle = (key: string) => {
  const next = new Set(opened.value);
  if (!next.delete(key)) {
    next.add(key);
  }
  opened.value = next;
};
const gameCount = computed(() => teams.value.reduce((sum, use) => sum + use.games.length, 0));
</script>
