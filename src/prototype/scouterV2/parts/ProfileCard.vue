<!-- PROTOTYPE: the player profile of mockup C, also the Profile tab of mockup E. -->
<template>
  <div class="tt-card sv-profile">
    <div class="sv-phead">
      <div>
        <h2>{{ name }}</h2>
        <div class="tt-muted tt-small">
          {{ summary.games }} Games · {{ dateOf(summary.first) }} – {{ dateOf(summary.last) }}
          <template v-if="scout.resultFormats.value.length > 0"> · {{ scout.resultFormats.value.map(shortFormat).join(", ") }}</template>
        </div>
      </div>
      <div class="sv-pkpis">
        <div><b>{{ percent(summary.won, summary.won + summary.lost) }}</b><span>won</span></div>
        <div><b>{{ summary.averageTurns }}</b><span>turns</span></div>
        <div><b>{{ percent(summary.forfeits, summary.games) }}</b><span>forfeits</span></div>
        <div><b>{{ summary.teraTurn || "–" }}</b><span>Tera turn</span></div>
      </div>
    </div>
    <div class="sv-pgrid">
      <div>
        <div class="tt-label">Formats</div>
        <button
          v-for="row in formats.slice(0, 7)"
          :key="row.key"
          type="button"
          class="sv-fbar"
          :class="{ on: scout.resultFormats.value.includes(row.key) }"
          @click="toggleFormat(row.key)"
        >
          <span>{{ shortFormat(row.key) }}</span>
          <span class="tt-bar"><i :style="{ width: `${(row.games / formats[0].games) * 100}%` }" /></span>
          <span class="tt-muted">{{ row.games }} · {{ percent(row.won, row.games) }}</span>
        </button>
      </div>
      <div>
        <div class="tt-label">Brings most</div>
        <div class="sv-ptiles">
          <button
            v-for="row in pokemon.slice(0, 12)"
            :key="row.key"
            type="button"
            class="sv-ptile"
            :title="`${row.key}: ${row.games} Games, ${percent(row.won, row.games)} won. Click: only Games with ${row.key}`"
            @click="scout.require([{ kind: 'pokemon', name: row.key, exclude: false }])"
          >
            <IconRenderer class="tt-pi" :name="row.key" />
            <span>{{ percent(row.games, summary.games) }}</span>
            <span :class="row.won / row.games >= 0.5 ? 'tt-wr good' : 'tt-wr bad'">{{ percent(row.won, row.games) }}</span>
          </button>
        </div>
        <div class="tt-muted tt-small">share of Games · won</div>
      </div>
      <div>
        <div class="tt-label">Leads</div>
        <div class="tt-kv">
          <div v-for="row in leads.slice(0, 5)" :key="row.key">
            <span><IconRenderer class="tt-pi sv-mini" :name="row.key.split(' + ')[0]" /> {{ row.key }}</span>
            <span class="tt-muted">{{ row.games }}</span>
          </div>
        </div>
        <div class="tt-label" style="margin-top: 10px">Tera</div>
        <div class="tt-kv">
          <div v-for="row in tera.slice(0, 5)" :key="row.key">
            <span><IconRenderer class="tt-pi sv-mini" :name="row.icon" /> {{ row.key }}</span>
            <span class="tt-muted">{{ row.games }}</span>
          </div>
          <div v-if="tera.length === 0" class="tt-muted">No Tera in these Games</div>
        </div>
      </div>
      <div>
        <div class="tt-label">Plays most against</div>
        <div class="tt-kv">
          <div v-for="row in rivals.slice(0, 6)" :key="row.key">
            <button type="button" class="tt-rowname" @click="scout.opponent.value = row.key">{{ row.key }}</button>
            <span class="tt-muted">{{ row.won }}–{{ row.games - row.won }}</span>
          </div>
        </div>
        <div class="tt-label" style="margin-top: 10px">Active</div>
        <div class="sv-months" :title="`Games per month, ${months[0]?.[0]} to ${months[months.length - 1]?.[0]}`">
          <i v-for="[month, count] in months" :key="month" :style="{ height: `${(count / most) * 100}%` }" :title="`${month}: ${count}`" />
        </div>
      </div>
    </div>
    <div class="sv-pgrid two">
      <div>
        <div class="tt-label" style="margin-bottom: 6px">Teams brought most</div>
        <div class="sv-topteams one">
          <div v-for="use in scout.teams.value.slice(0, 3)" :key="use.key" class="sv-topteam">
            <TeamIcons :team="use.team" />
            <span class="tt-small"><b>{{ use.games.length }}</b> Games · {{ use.won }}–{{ use.lost }} · {{ use.formats.map(shortFormat).join(", ") }}</span>
          </div>
        </div>
      </div>
      <div>
        <div class="tt-label" style="margin-bottom: 6px">Cores they come back to</div>
        <div class="tt-kv">
          <div v-for="core in cores.slice(0, 6)" :key="core.key">
            <span>
              <IconRenderer v-for="mon in core.pokemon" :key="mon" class="tt-pi sv-mini" :name="mon" />
              {{ core.pokemon.join(" + ") }}
            </span>
            <span class="tt-muted">{{ core.games }} Games · {{ core.teams }} Teams</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  dateOf,
  formatsOf,
  leadPairings,
  monthsOf,
  opponents,
  percent,
  pokemonWinRates,
  shortFormat,
  summaryOf,
  teraUsage,
} from "../mock";
import type { MockScout } from "../useMockScout";

const properties = defineProps<{ scout: MockScout }>();

const name = computed(() => properties.scout.searched.value?.names.join(" + ") ?? "");
const games = computed(() => properties.scout.shown.value);
const summary = computed(() => summaryOf(games.value));
const formats = computed(() => formatsOf(properties.scout.games.value));
const pokemon = computed(() => pokemonWinRates(games.value));
const tera = computed(() => teraUsage(games.value));
const rivals = computed(() => opponents(games.value));
const months = computed(() => monthsOf(games.value));
const most = computed(() => Math.max(1, ...months.value.map(([, count]) => count)));
const leads = computed(() => {
  const counts = new Map<string, number>();
  for (const row of leadPairings(games.value)) {
    const mine = row.key.split(" vs ")[0];
    counts.set(mine, (counts.get(mine) ?? 0) + row.games);
  }
  return [...counts].map(([key, count]) => ({ key, games: count })).sort((a, b) => b.games - a.games);
});
/** Three Pokémon that come back together across different Teams. */
const cores = computed(() => {
  const found = new Map<string, { pokemon: string[]; games: number; teams: Set<string> }>();
  for (const use of properties.scout.teams.value) {
    const names = use.team.pokemon.map((mon) => mon.name).sort();
    for (let a = 0; a < names.length; a++) {
      for (let b = a + 1; b < names.length; b++) {
        for (let c = b + 1; c < names.length; c++) {
          const key = `${names[a]}|${names[b]}|${names[c]}`;
          const core = found.get(key) ?? { pokemon: [names[a], names[b], names[c]], games: 0, teams: new Set<string>() };
          core.games += use.games.length;
          core.teams.add(use.key);
          found.set(key, core);
        }
      }
    }
  }
  return [...found.entries()]
    .map(([key, core]) => ({ key, pokemon: core.pokemon, games: core.games, teams: core.teams.size }))
    .filter((core) => core.teams > 1)
    .sort((a, b) => b.teams - a.teams || b.games - a.games);
});
const toggleFormat = (format: string) => {
  const chosen = properties.scout.resultFormats.value;
  properties.scout.resultFormats.value = chosen.includes(format)
    ? chosen.filter((other) => other !== format)
    : [...chosen, format];
};
</script>
