<template>
  <div class="sv-profile">
    <!-- Hero Summary Card -->
    <div class="tt-card sv-pcard">
      <div class="sv-phead">
        <div>
          <h2>{{ name }}</h2>
          <div class="tt-muted tt-small">
            {{ formatCount(summary.games) }}
            {{ summary.games === 1 ? "Game" : "Games" }}
            <template v-if="summary.games > 0">
              · {{ dateOf(summary.first) }} –
              {{ dateOf(summary.last) }}</template
            >
            <template v-if="chosenFormats.length > 0">
              · {{ chosenFormats.map(formatLabel).join(", ") }}</template
            >
          </div>
        </div>
        <div class="sv-pkpis">
          <div v-if="decided > 0">
            <b :class="winRateClass(summary.won, decided)">{{
              percent(summary.won, decided)
            }}</b>
            <span>{{ summary.won }}–{{ summary.lost }} won</span>
            <div class="sv-kpibar" aria-hidden="true">
              <i :style="{ width: `${(summary.won / decided) * 100}%` }" />
            </div>
          </div>
          <div>
            <b>{{ formatCount(scout.teamCount.value) }}</b>
            <span>{{ scout.teamCount.value === 1 ? "team" : "teams" }}</span>
          </div>
          <div>
            <b>{{ summary.averageTurns || "–" }}</b>
            <span>avg turns</span>
          </div>
          <div v-if="tera">
            <b>{{ summary.teraTurn ? `T${summary.teraTurn}` : "–" }}</b>
            <span>avg Tera</span>
          </div>
        </div>
      </div>
    </div>

    <div v-if="summary.games === 0" class="tt-note">
      No Games fit the filters.
      <button
        v-if="scout.refinements.value > 0"
        type="button"
        class="tt-btn link"
        @click="scout.clearRefinements()"
      >
        Clear filters
      </button>
    </div>

    <template v-else>
      <!-- Activity & Top Pokémon -->
      <div class="sv-pgrid two">
        <div class="tt-card sv-pcard sv-pfill">
          <div class="tt-line" style="justify-content: space-between">
            <div>
              <div class="tt-label">Activity: Games per month</div>
              <div class="tt-muted tt-small">
                Click a bar to filter Games to that month
              </div>
            </div>
            <div
              v-if="decided > 0"
              class="tt-line tt-small tt-muted"
              style="gap: 8px"
            >
              <span class="sv-legend"><i class="win" />Won</span>
              <span class="sv-legend"><i class="loss" />Lost</span>
            </div>
          </div>
          <ScoutActivity
            :months="months"
            :selected-month="scout.state.value.refine.month"
            @pick="toggleMonth"
          />
        </div>

        <div class="tt-card sv-pcard">
          <div class="tt-line" style="justify-content: space-between">
            <div class="tt-label">Brings most</div>
            <span class="tt-muted tt-small"
              >share · win % · click filters<span class="tt-clickhint"
                >, {{ leaveOutHint }}</span
              ></span
            >
          </div>
          <div class="sv-ptiles">
            <button
              v-for="row in pokemon.slice(0, 12)"
              :key="row.key"
              type="button"
              class="sv-ptile"
              :title="`${row.key}: ${row.games} Games, ${percent(row.won, row.decided)} won. Click: only Games with ${row.key} · ${leaveOutKey}+click: the Games without`"
              @click="pickPokemon(row.key, $event)"
            >
              <IconRenderer class="tt-pi" :name="row.key" />
              <span class="sv-ptilename">{{ row.key }}</span>
              <span class="sv-ptilestats">
                <span>{{ percent(row.games, summary.games) }}</span>
                <span :class="winRateClass(row.won, row.decided)">{{
                  percent(row.won, row.decided)
                }}</span>
              </span>
            </button>
          </div>
        </div>
      </div>

      <!-- 3-Column Breakdown: Formats, Clickable Leads/Tera, Opponents -->
      <div class="sv-pgrid">
        <div class="tt-card sv-pcard">
          <div class="sv-plabel">
            <div class="tt-label">Formats</div>
            <span class="tt-muted tt-small tt-clickhint">{{
              leaveOutHint
            }}</span>
          </div>
          <div>
            <button
              v-for="row in formats.slice(0, 7)"
              :key="row.key"
              type="button"
              class="sv-fbar"
              :class="{
                on: chosenFormats.includes(row.key),
                neg: chosenFormats.includes(`-${row.key}`),
              }"
              :title="`Only ${scout.formatName(row.key)} · ${leaveOutKey}+click: the Games without`"
              @click="toggleFormat(row.key, $event)"
            >
              <span>{{ scout.shortFormat(row.key) }}</span>
              <span class="tt-bar"
                ><i
                  :style="{
                    width: `${formatsTotal > 0 ? (row.games / formatsTotal) * 100 : 0}%`,
                  }"
              /></span>
              <span class="tt-muted"
                >{{ row.games }} · {{ percent(row.won, row.decided) }}</span
              >
            </button>
          </div>
        </div>

        <div class="tt-card sv-pcard">
          <div class="sv-plabel">
            <div class="tt-label">Leads</div>
            <span
              v-if="tera || leads.some((row) => !row.key.includes(' + '))"
              class="tt-muted tt-small tt-clickhint"
              >{{ leaveOutHint }}</span
            >
          </div>
          <div class="tt-kv">
            <div v-for="row in leads.slice(0, 5)" :key="row.key">
              <button
                type="button"
                class="tt-btn link sv-kvlink"
                :title="
                  row.key.includes(' + ')
                    ? `Only Games leading ${row.key}`
                    : `Only Games leading ${row.key} · ${leaveOutKey}+click: the Games without`
                "
                @click="pickLead(row.key, $event)"
              >
                <span class="sv-minis"
                  ><IconRenderer
                    v-for="mon in row.key.split(' + ')"
                    :key="mon"
                    class="tt-pi tt-mini"
                    :name="mon" /></span
                >{{ row.key }}
              </button>
              <span class="tt-muted"
                >{{ row.games }} · {{ percent(row.won, row.decided) }}</span
              >
            </div>
            <div v-if="leads.length === 0" class="tt-muted">No leads seen</div>
          </div>
          <template v-if="tera">
            <div class="tt-label" style="margin-top: 8px">Tera</div>
            <div class="tt-kv">
              <div v-for="row in teras.slice(0, 5)" :key="row.key">
                <button
                  type="button"
                  class="tt-btn link sv-kvlink"
                  :title="`Only Games with ${row.key} · ${leaveOutKey}+click: the Games without`"
                  @click="pickTera(row.key, $event)"
                >
                  <span class="sv-minis"
                    ><IconRenderer
                      class="tt-pi tt-mini"
                      :name="row.key.split(': ')[0]" /></span
                  >{{ row.key.replace(": ", " → ") }}
                </button>
                <span class="tt-muted">{{ row.games }}</span>
              </div>
              <div v-if="teras.length === 0" class="tt-muted">
                No Tera in these Games
              </div>
            </div>
          </template>
        </div>

        <div class="tt-card sv-pcard">
          <div class="sv-plabel">
            <div class="tt-label">Plays most against</div>
            <span class="tt-muted tt-small tt-clickhint">{{
              leaveOutHint
            }}</span>
          </div>
          <div class="tt-kv">
            <div v-for="row in rivals.slice(0, 8)" :key="row.key">
              <button
                type="button"
                class="tt-btn link"
                :title="`Only Games against ${row.key} · ${leaveOutKey}+click: every Game but those`"
                @click="pickOpponent(row.key, $event)"
              >
                {{ row.key }}
              </button>
              <span :class="winRateClass(row.won, row.decided)">
                {{ row.won }}–{{ row.decided - row.won }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Signature Teams (jumps straight to & expands that Team) & Recurring Cores -->
      <div class="sv-pgrid two">
        <div class="tt-card sv-pcard">
          <div class="tt-label">Teams brought most</div>
          <div class="sv-topteams">
            <button
              v-for="entry in topTeams"
              :key="entry.use.key"
              type="button"
              class="sv-topteam"
              title="Open this Team in the Teams tab"
              @click="scout.openTeam(entry.use.key)"
            >
              <TeamIcons :team="entry.use.team" />
              <span class="tt-small"
                ><b>{{ entry.use.games.length }}</b>
                {{ entry.use.games.length === 1 ? "Game" : "Games" }} ·
                {{ entry.won }}–{{ entry.lost }} ·
                {{ scout.shortFormat(entry.use.games[0].game.format) }} →</span
              >
            </button>
          </div>
        </div>

        <div class="tt-card sv-pcard">
          <div class="tt-label">Cores they come back to</div>
          <div class="tt-kv">
            <div v-for="core in cores.slice(0, 6)" :key="core.pokemon.join()">
              <button
                type="button"
                class="tt-btn link sv-kvlink"
                title="Only Games with these three"
                @click="
                  scout.require(
                    core.pokemon.map((mon) => ({
                      kind: 'pokemon',
                      name: mon,
                      exclude: false,
                    })),
                    core.pokemon.join(' + '),
                  )
                "
              >
                <span class="sv-minis"
                  ><IconRenderer
                    v-for="mon in core.pokemon"
                    :key="mon"
                    class="tt-pi tt-mini"
                    :name="mon" /></span
                >{{ core.pokemon.join(" + ") }}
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
    </template>
  </div>
</template>

<script setup lang="ts">
import {
  coresOf,
  formatsOf,
  hasTera,
  leadsOf,
  monthsOf,
  opponentsOf,
  pokemonOf,
  summaryOf,
  terasOf,
} from "@/scout/games";
import { toggledFormat, withOpponent } from "@/scout/search";
import type { ScoutView } from "@/scout/useScout";
import { formatCount } from "@/tournament/model";
import { leaveOutHint, leaveOutKey, leavesOut } from "@/util/leaveOut";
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
const decided = computed(() => summary.value.won + summary.value.lost);
// Formats respect every other active filter (Month, Opponent, Pokémon) while still letting you toggle Formats
const formats = computed(() =>
  formatsOf(properties.scout.shownIgnoringFormats.value),
);
const formatsTotal = computed(() => {
  let total = 0;
  for (const row of formats.value) {
    total += row.games;
  }
  return total;
});
const pokemon = computed(() => pokemonOf(shown.value));
const leads = computed(() => leadsOf(shown.value));
const teras = computed(() => terasOf(shown.value));
const rivals = computed(() => opponentsOf(shown.value));
const months = computed(() => monthsOf(shown.value));
const tera = computed(() => hasTera(shown.value));
const cores = computed(() => coresOf(properties.scout.allTeams.value));

const topTeams = computed(() =>
  properties.scout.allTeams.value.slice(0, 3).map((use) => {
    let won = 0;
    let lost = 0;
    for (const scouted of use.games) {
      if (scouted.result === "won") {
        won++;
      } else if (scouted.result === "lost") {
        lost++;
      }
    }
    return { use, won, lost };
  }),
);

/** Only colour win rates once sample size is meaningful (>= 5 decided Games). */
const winRateClass = (won: number, totalDecided: number) => {
  if (totalDecided < 5) {
    return "tt-muted";
  }
  const ratio = won / totalDecided;
  if (ratio >= 0.55) {
    return "tt-wr good";
  }
  return ratio <= 0.45 ? "tt-wr bad" : "tt-muted";
};

const toggleFormat = (format: string, event: MouseEvent) =>
  properties.scout.refine({
    formats: toggledFormat(chosenFormats.value, format, leavesOut(event)),
  });

const formatLabel = (entry: string) =>
  entry.startsWith("-")
    ? `without ${properties.scout.shortFormat(entry.slice(1))}`
    : properties.scout.shortFormat(entry);

const toggleMonth = (month: string) => {
  const current = properties.scout.state.value.refine.month;
  const next = current === month ? "" : month;
  properties.scout.refine(
    { month: next },
    next ? `Filtered to Games in ${next}` : "Cleared month filter",
  );
};

const pickPokemon = (name: string, event: MouseEvent) =>
  properties.scout.require(
    [{ kind: "pokemon", name, exclude: leavesOut(event) }],
    name,
  );

const pickOpponent = (name: string, event: MouseEvent) => {
  const scout = properties.scout;
  if (leavesOut(event)) {
    scout.refine(
      {
        opponents: withOpponent(scout.state.value.refine.opponents, name, true),
      },
      `Left out the Games against ${name}`,
    );
  } else {
    scout.refine({ opponents: [name] }, `Filtered to Games against ${name}`);
  }
};

const pickLead = (key: string, event: MouseEvent) => {
  const leadMons = key.split(" + ").filter(Boolean);
  // "not this pair" is no filter of its own: leaving each one out would drop more
  const exclude = leavesOut(event) && leadMons.length === 1;
  properties.scout.require(
    leadMons.map((mon) => ({ kind: "lead", name: mon, exclude })),
    `lead ${key}`,
  );
};

const pickTera = (key: string, event: MouseEvent) => {
  const colon = key.lastIndexOf(": ");
  if (colon === -1) {
    return;
  }
  const mon = key.slice(0, colon);
  const type = key.slice(colon + 2);
  properties.scout.require(
    [{ kind: "tera", name: type, on: mon, exclude: leavesOut(event) }],
    `Tera ${type} ${mon}`,
  );
};

const dateOf = (time: number) =>
  new Date(time * 1000).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
</script>
