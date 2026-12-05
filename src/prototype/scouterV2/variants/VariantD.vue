<!-- PROTOTYPE, mockup D: two players side by side, in a Format both play, with their Games against each other. -->
<template>
  <div>
    <div class="sv-vs">
      <ScoutSearch :scout="left" placeholder="First player" />
      <b class="tt-muted">vs</b>
      <ScoutSearch :scout="right" placeholder="Second player" />
    </div>
    <template v-if="left.searched.value && right.searched.value">
      <div class="tt-line" style="margin: 12px 0">
        <span class="tt-label">In</span>
        <div class="tt-seg">
          <button v-for="format in shared.slice(0, 6)" :key="format" type="button" :class="{ on: format === chosen }" @click="pick(format)">
            {{ shortFormat(format) }}
          </button>
          <button type="button" :class="{ on: chosen === '' }" @click="pick('')">All Formats</button>
        </div>
      </div>

      <div class="tt-card sv-h2h">
        <div class="tt-line">
          <h3>Against each other</h3>
          <span class="tt-small">
            <b>{{ headToHead.filter((game) => game.result === "won").length }}–{{ headToHead.filter((game) => game.result === "lost").length }}</b>
            for {{ nameOf(left) }} in {{ headToHead.length }} Games (all Formats)
          </span>
        </div>
        <div class="tt-mlist">
          <GameCard v-for="game in headToHead.slice(0, 4)" :key="game.raw.id" :game="game" />
        </div>
      </div>

      <div class="sv-cols">
        <div v-for="side in [left, right]" :key="nameOf(side)" class="tt-stack">
          <div class="tt-line"><h2>{{ nameOf(side) }}</h2><span class="tt-muted tt-small">{{ side.shown.value.length }} Games</span></div>
          <div class="tt-kpis">
            <div class="tt-card tt-kpi"><span class="tt-label">Won</span><b>{{ percent(won(side), side.shown.value.length) }}</b></div>
            <div class="tt-card tt-kpi"><span class="tt-label">Turns</span><b>{{ summaryOf(side.shown.value).averageTurns }}</b></div>
            <div class="tt-card tt-kpi"><span class="tt-label">Forfeits</span><b>{{ percent(summaryOf(side.shown.value).forfeits, side.shown.value.length) }}</b></div>
          </div>
          <div>
            <div class="tt-label">Brings most</div>
            <div class="sv-ptiles">
              <div v-for="row in pokemonWinRates(side.shown.value).slice(0, 10)" :key="row.key" class="sv-ptile">
                <IconRenderer class="tt-pi" :name="row.key" />
                <span>{{ percent(row.games, side.shown.value.length) }}</span>
                <span :class="row.won / row.games >= 0.5 ? 'tt-wr good' : 'tt-wr bad'">{{ percent(row.won, row.games) }}</span>
              </div>
            </div>
          </div>
          <div>
            <div class="tt-label">Teams brought most</div>
            <div class="sv-topteams one">
              <div v-for="use in side.teams.value.slice(0, 4)" :key="use.key" class="sv-topteam">
                <TeamIcons :team="use.team" />
                <span class="tt-small"><b>{{ use.games.length }}</b> Games · {{ use.won }}–{{ use.lost }}<template v-if="use.leads[0]"> · led {{ use.leads[0][0] }}</template></span>
              </div>
            </div>
          </div>
          <div>
            <div class="tt-label">Tera</div>
            <div class="tt-kv">
              <div v-for="row in teraUsage(side.shown.value).slice(0, 4)" :key="row.key">
                <span><IconRenderer class="tt-pi sv-mini" :name="row.icon" /> {{ row.key }}</span><span class="tt-muted">{{ row.games }}</span>
              </div>
              <div v-if="teraUsage(side.shown.value).length === 0" class="tt-muted">No Tera in these Games</div>
            </div>
          </div>
          <button type="button" class="tt-btn" style="justify-self: start">Open {{ nameOf(side) }} in the full view</button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { toId } from "@/tournament/model";
import { formatsOf, percent, pokemonWinRates, shortFormat, summaryOf, teraUsage } from "../mock";
import GameCard from "../parts/GameCard.vue";
import ScoutSearch from "../parts/ScoutSearch.vue";
import { useMockScout, type MockScout } from "../useMockScout";

const left = useMockScout("soulwind");
const right = useMockScout("starmaster");
onMounted(() => {
  left.scout();
  left.loadAll();
  right.scout();
  right.loadAll();
});

const nameOf = (side: MockScout) => side.searched.value?.names.join(" + ") ?? "";
const won = (side: MockScout) => side.shown.value.filter((game) => game.result === "won").length;

const shared = computed(() => {
  const theirs = new Map(formatsOf(right.games.value).map((row) => [row.key, row.games]));
  return formatsOf(left.games.value)
    .filter((row) => theirs.has(row.key))
    .sort((a, b) => Math.min(b.games, theirs.get(b.key) ?? 0) - Math.min(a.games, theirs.get(a.key) ?? 0))
    .map((row) => row.key);
});
const chosen = ref<string | null>(null);
watch(shared, (formats) => {
  if (chosen.value === null && formats.length > 0) {
    pick(formats[0]);
  }
});
const pick = (format: string) => {
  chosen.value = format;
  left.resultFormats.value = format ? [format] : [];
  right.resultFormats.value = format ? [format] : [];
};

const headToHead = computed(() =>
  left.games.value.filter((game) => toId(game.theirs.alt) === toId(nameOf(right))),
);
</script>
