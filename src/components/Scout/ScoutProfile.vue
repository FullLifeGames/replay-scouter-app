<template>
  <div class="tt-card sv-profile">
    <div class="sv-phead">
      <div>
        <h2>{{ name }}</h2>
        <div class="tt-muted tt-small">
          {{ formatCount(summary.games) }} Games
          <template v-if="summary.games > 0">
            · {{ dateOf(summary.first) }} – {{ dateOf(summary.last) }}</template
          >
          <template v-if="chosenFormats.length > 0">
            · {{ chosenFormats.map(scout.shortFormat).join(", ") }}</template
          >
        </div>
      </div>
      <div class="sv-pkpis">
        <div>
          <b>{{ percent(summary.won, summary.won + summary.lost) }}</b
          ><span>won</span>
        </div>
        <div>
          <b>{{ summary.averageTurns || "–" }}</b
          ><span>turns</span>
        </div>
        <div>
          <b>{{ percent(summary.forfeits, summary.games) }}</b
          ><span>forfeits</span>
        </div>
        <div>
          <b>{{ summary.teraTurn || "–" }}</b
          ><span>Tera turn</span>
        </div>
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
          :class="{ on: chosenFormats.includes(row.key) }"
          :title="`Only ${scout.formatName(row.key)}`"
          @click="toggleFormat(row.key)"
        >
          <span>{{ scout.shortFormat(row.key) }}</span>
          <span class="tt-bar"
            ><i :style="{ width: `${(row.games / formats[0].games) * 100}%` }"
          /></span>
          <span class="tt-muted"
            >{{ row.games }} · {{ percent(row.won, row.decided) }}</span
          >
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
            :title="`${row.key}: ${row.games} Games, ${percent(row.won, row.decided)} won. Click: only Games with ${row.key}`"
            @click="
              scout.require([
                { kind: 'pokemon', name: row.key, exclude: false },
              ])
            "
          >
            <IconRenderer class="tt-pi" :name="row.key" />
            <span>{{ percent(row.games, summary.games) }}</span>
            <span
              :class="row.won * 2 >= row.decided ? 'tt-wr good' : 'tt-wr bad'"
              >{{ percent(row.won, row.decided) }}</span
            >
          </button>
        </div>
        <div class="tt-muted tt-small">share of Games · won</div>
      </div>
      <div>
        <div class="tt-label">Leads</div>
        <div class="tt-kv">
          <div v-for="row in leads.slice(0, 5)" :key="row.key">
            <span
              ><IconRenderer
                class="tt-pi tt-mini"
                :name="row.key.split(' + ')[0]"
              />
              {{ row.key }}</span
            >
            <span class="tt-muted">{{ row.games }}</span>
          </div>
          <div v-if="leads.length === 0" class="tt-muted">No leads seen</div>
        </div>
        <div class="tt-label" style="margin-top: 10px">Tera</div>
        <div class="tt-kv">
          <div v-for="row in teras.slice(0, 5)" :key="row.key">
            <span
              ><IconRenderer
                class="tt-pi tt-mini"
                :name="row.key.split(': ')[0]"
              />
              {{ row.key.replace(": ", " → ") }}</span
            >
            <span class="tt-muted">{{ row.games }}</span>
          </div>
          <div v-if="teras.length === 0" class="tt-muted">
            No Tera in these Games
          </div>
        </div>
      </div>
      <div>
        <div class="tt-label">Plays most against</div>
        <div class="tt-kv">
          <div v-for="row in rivals.slice(0, 6)" :key="row.key">
            <button
              type="button"
              class="tt-btn link"
              :title="`Only Games against ${row.key}`"
              @click="scout.refine({ opponent: row.key })"
            >
              {{ row.key }}
            </button>
            <span class="tt-muted"
              >{{ row.won }}–{{ row.decided - row.won }}</span
            >
          </div>
        </div>
        <div class="tt-label" style="margin-top: 10px">Active</div>
        <div
          class="sv-months"
          :title="
            months.length > 0
              ? `Games per month, ${months[0][0]} to ${months.at(-1)![0]}`
              : ''
          "
        >
          <i
            v-for="[month, count] in months"
            :key="month"
            :style="{ height: `${(count / most) * 100}%` }"
            :title="`${month}: ${count}`"
          />
        </div>
      </div>
    </div>
    <div class="sv-pgrid two">
      <div>
        <div class="tt-label" style="margin-bottom: 6px">
          Teams brought most
        </div>
        <div class="sv-topteams">
          <button
            v-for="use in scout.allTeams.value.slice(0, 3)"
            :key="use.key"
            type="button"
            class="sv-topteam"
            title="Show the Teams"
            @click="scout.update({ tab: 'teams' })"
          >
            <TeamIcons :team="use.team" />
            <span class="tt-small"
              ><b>{{ use.games.length }}</b>
              {{ use.games.length === 1 ? "Game" : "Games" }} ·
              {{ wins(use) }}–{{ losses(use) }} ·
              {{ scout.shortFormat(use.games[0].game.format) }}</span
            >
          </button>
        </div>
      </div>
      <div>
        <div class="tt-label" style="margin-bottom: 6px">
          Cores they come back to
        </div>
        <div class="tt-kv">
          <div v-for="core in cores.slice(0, 6)" :key="core.pokemon.join()">
            <button
              type="button"
              class="tt-btn link"
              title="Only Games with these three"
              @click="
                scout.require(
                  core.pokemon.map((mon) => ({
                    kind: 'pokemon',
                    name: mon,
                    exclude: false,
                  })),
                )
              "
            >
              <IconRenderer
                v-for="mon in core.pokemon"
                :key="mon"
                class="tt-pi tt-mini"
                :name="mon"
              />
              {{ core.pokemon.join(" + ") }}
            </button>
            <span class="tt-muted"
              >{{ core.games }} Games · {{ core.teams }} Teams</span
            >
          </div>
          <div v-if="cores.length === 0" class="tt-muted">
            No three Pokémon come back in different Teams
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  coresOf,
  formatsOf,
  leadsOf,
  monthsOf,
  opponentsOf,
  pokemonOf,
  summaryOf,
  terasOf,
  type ScoutTeam,
} from "@/scout/games";
import type { ScoutView } from "@/scout/useScout";
import { formatCount } from "@/tournament/model";
import { percent } from "./percent";

const properties = defineProps<{ scout: ScoutView }>();

const name = computed(
  () => properties.scout.state.value.search?.names.join(" + ") ?? "",
);
const chosenFormats = computed(
  () => properties.scout.state.value.refine.formats,
);
const shown = computed(() => properties.scout.shown.value);
const summary = computed(() => summaryOf(shown.value));
// the Formats of every Game read, so that a chosen one can be chosen away again
const formats = computed(() => formatsOf(properties.scout.loaded.value));
const pokemon = computed(() => pokemonOf(shown.value));
const leads = computed(() => leadsOf(shown.value));
const teras = computed(() => terasOf(shown.value));
const rivals = computed(() => opponentsOf(shown.value));
const months = computed(() => monthsOf(shown.value));
const most = computed(() =>
  Math.max(1, ...months.value.map(([, count]) => count)),
);
const cores = computed(() => coresOf(properties.scout.allTeams.value));

const wins = (use: ScoutTeam) =>
  use.games.filter((scouted) => scouted.result === "won").length;
const losses = (use: ScoutTeam) =>
  use.games.filter((scouted) => scouted.result === "lost").length;

const toggleFormat = (format: string) => {
  const chosen = chosenFormats.value;
  properties.scout.refine({
    formats: chosen.includes(format)
      ? chosen.filter((other) => other !== format)
      : [...chosen, format],
  });
};

const dateOf = (time: number) =>
  new Date(time * 1000).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
</script>
