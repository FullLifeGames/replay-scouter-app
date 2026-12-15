<template>
  <div class="tt sv">
    <ScoutStart v-if="!state.search" :scout="scout" />
    <template v-else>
      <!-- Compact Collapsible Query Header -->
      <header class="tt-card sv-querybar">
        <div class="sv-querytop">
          <div class="sv-queryid">
            <h2>{{ title }}</h2>
            <span class="tt-muted tt-small">
              {{ formatCount(scout.games.value.length) }}
              {{ scout.games.value.length === 1 ? "Game" : "Games" }}
              <template v-if="scout.refinements.value > 0">
                of {{ formatCount(scout.replayCount.value) }} read</template
              >
              · {{ formatCount(scout.teamCount.value) }}
              {{ scout.teamCount.value === 1 ? "Team" : "Teams" }}
              <template v-if="oldest"> · back to {{ oldest }}</template>
            </span>
            <button
              type="button"
              class="tt-btn tt-small"
              :aria-expanded="editingSearch"
              @click="editingSearch = !editingSearch"
            >
              {{ editingSearch ? "Hide search" : "Edit search" }}
            </button>
          </div>
          <div class="sv-queryactions tt-small">
            <template v-if="scout.loading.value">
              <ScoutProgress :scout="scout" />
              <button
                type="button"
                class="tt-btn tt-small"
                @click="scout.stop()"
              >
                Stop
              </button>
            </template>
            <template v-else-if="scout.more.value">
              <div class="tt-seg tt-sub">
                <button type="button" @click="scout.loadOlder()">
                  + Load {{ scout.pageSize }} older
                </button>
                <button type="button" @click="scout.loadAll()">Load all</button>
              </div>
            </template>
            <span
              v-else-if="scout.replayCount.value > 0 && !scout.localMode.value"
              class="tt-muted"
              >All replays read</span
            >
            <span class="tt-muted sv-querylinks">
              <RouterLink v-if="tournamentLink" :to="tournamentLink"
                >Tournament Games ↗</RouterLink
              >
              <template v-if="tournamentLink"> · </template>
              <button type="button" class="tt-btn link" @click="scout.reset()">
                New search
              </button>
              ·
              <a :href="classicHref" @click.prevent="toClassic">Classic view</a>
            </span>
          </div>
        </div>
        <div v-if="editingSearch" class="sv-queryedit">
          <ScoutSearchBox :scout="scout" />
        </div>
      </header>

      <div class="tt-layout">
        <aside><ScoutFilters :scout="scout" /></aside>
        <section style="min-width: 0">
          <div class="tt-tabs" role="tablist">
            <button
              v-for="[tab, label, count] in tabs"
              :key="tab"
              type="button"
              role="tab"
              :aria-selected="shownTab === tab"
              :class="{ on: shownTab === tab }"
              @click="scout.update({ tab })"
            >
              {{ label }}
              <span v-if="count !== null" class="tt-muted tt-small"
                >({{ formatCount(count) }})</span
              >
            </button>
          </div>

          <ActiveFiltersBar
            :chips="activeFilterChips"
            @clear="scout.clearRefinements()"
          />

          <div v-if="scout.failure.value" class="tt-note error" role="alert">
            Showdown could not be read: {{ scout.failure.value }}.
            <button
              type="button"
              class="tt-btn link"
              @click="scout.loadOlder()"
            >
              Try again
            </button>
          </div>
          <div
            v-else-if="scout.replayCount.value === 0 && !scout.loading.value"
            class="tt-note"
          >
            Showdown has no public replays for this search.
          </div>

          <!-- Compact one-line summary above Teams so returning users get Teams immediately + v2 insight -->
          <div
            v-if="
              shownTab === 'teams' &&
              scout.replayCount.value > 0 &&
              hasPlayerNames &&
              teamSummary.games > 0
            "
            class="sv-summarystrip tt-small"
          >
            <span v-if="teamSummary.won + teamSummary.lost > 0">
              <b
                :class="
                  teamSummary.won >= teamSummary.lost
                    ? 'tt-wr good'
                    : 'tt-wr bad'
                "
                >{{
                  percent(teamSummary.won, teamSummary.won + teamSummary.lost)
                }}
                won</b
              >
              <span class="tt-muted">
                ({{ teamSummary.won }}–{{ teamSummary.lost }})</span
              >
            </span>
            <span v-if="teamSummary.averageTurns > 0" class="tt-muted">
              · {{ teamSummary.averageTurns }} turns avg
            </span>
            <button
              type="button"
              class="tt-btn link"
              style="margin-left: auto"
              @click="scout.update({ tab: 'profile' })"
            >
              Open Player Profile →
            </button>
          </div>

          <div
            v-if="scout.loading.value && scout.replayCount.value === 0"
            class="tt-note"
          >
            Reading replays from Showdown…
          </div>

          <!-- DEFAULT TAB: TEAMS (familiar to Classic Replay Scouter users!) -->
          <TeamsTab
            v-else-if="shownTab === 'teams'"
            :sides="scout.sides.value"
            :teams="scout.teams.value"
            :as="state.teamsAs"
            :sort="scout.teamSort.value"
            :reversed="state.reversed"
            :heading="title"
            :format-name="scout.formatName"
            :highlight="scout.highlight.value"
            :focused-key="scout.focusedTeamKey.value"
            rule="The same six Pokémon in a Format are one Team; in Games without Team Preview (Gen 1–4) the lead too."
            move-counts
            @update:as="(teamsAs) => scout.update({ teamsAs })"
          >
            <template #controls>
              <SortControl
                id="sv-teams-sort"
                :keys="teamSortKeys"
                :sort="scout.teamSort.value"
                :reversed="state.reversed"
                @update="(sort, reversed) => scout.update({ sort, reversed })"
              />
              <label class="tt-small sv-switchline">
                <input
                  type="checkbox"
                  :checked="state.repeated"
                  @change="scout.update({ repeated: !state.repeated })"
                />
                Only repeated Teams
                <span class="tt-muted">({{ repeatedCount }})</span>
              </label>
            </template>
          </TeamsTab>

          <!-- GAMES TAB -->
          <div v-else-if="shownTab === 'games'" class="tt-mlist">
            <div class="tt-line" style="margin-bottom: 4px">
              <SortControl
                id="sv-games-sort"
                :keys="gameSortKeys"
                :sort="scout.gameSort.value"
                :reversed="state.reversed"
                @update="(sort, reversed) => scout.update({ sort, reversed })"
              />
            </div>
            <ScoutGameCard
              v-for="scouted in scout.games.value.slice(0, limit)"
              :key="scouted.game.id"
              :scouted="scouted"
              :format-name="scout.formatName"
              :short-format="scout.shortFormat"
              :has-highlight="scout.hasHighlight.value"
              :against-highlight="scout.againstHighlight.value"
            />
            <div
              v-if="
                scout.games.value.length === 0 &&
                scout.replayCount.value > 0 &&
                !scout.loading.value
              "
              class="tt-note"
            >
              No Games fit the filters.
              <button
                type="button"
                class="tt-btn link"
                @click="scout.clearRefinements()"
              >
                Clear filters
              </button>
            </div>
            <button
              v-if="scout.games.value.length > limit"
              type="button"
              class="tt-btn"
              @click="limit += 50"
            >
              Show {{ Math.min(50, scout.games.value.length - limit) }} more
              Games
            </button>
          </div>

          <!-- PROFILE TAB (now supports 1 player OR multi-alt players!) -->
          <ScoutProfile v-else-if="shownTab === 'profile'" :scout="scout" />

          <!-- STATS TAB -->
          <div v-else class="tt-stack">
            <ScoutSummary :games="scout.shown.value" />
            <StatsTab
              :sides="scout.sides.value"
              :format="state.statsFormat"
              :table="state.statsTable"
              :format-name="scout.formatName"
              @update:format="(statsFormat) => scout.update({ statsFormat })"
              @update:table="(statsTable) => scout.update({ statsTable })"
              @require="
                (conditions, about, against) =>
                  scout.require(conditions, about, against)
              "
            />
          </div>
        </section>
      </div>
    </template>

    <UndoToast
      :text="scout.toast.value?.text"
      @undo="scout.undo()"
      @dismiss="scout.dismissToast()"
    />
  </div>
</template>

<script setup lang="ts">
import "@/assets/tournament-teams.css";
import "@/assets/scouter.css";
import { percent } from "@/components/Scout/percent";
import type { FilterChip } from "@/components/Tournament/ActiveFiltersBar.vue";
import { scoutingKey, statsContextKey } from "@/components/Tournament/scouting";
import { summaryOf } from "@/scout/games";
import {
  gameSortKeys,
  rememberViewChoice,
  searchLabel,
  teamSortKeys,
  toClassicQuery,
  type ScoutTab,
} from "@/scout/search";
import { useScout } from "@/scout/useScout";
import {
  conditionText,
  kindLabels,
  withoutCondition,
} from "@/tournament/filter";
import { loadPlayers } from "@/tournament/files";
import { buildPlayers, formatCount, toId } from "@/tournament/model";

const scout = useScout();
provide(scoutingKey, true);
provide(statsContextKey, { unit: "Games", hideTournamentKpis: true });

const state = scout.state;
const router = useRouter();
const editingSearch = ref(false);

const hasPlayerNames = computed(
  () => (state.value.search?.names.length ?? 0) >= 1,
);

const tabs = computed<[ScoutTab, string, number | null][]>(() => [
  ["teams", "Teams", scout.teamCount.value],
  ["games", "Games", scout.games.value.length],
  ["stats", "Stats", null],
  ...(hasPlayerNames.value
    ? ([["profile", "Profile", null]] as [ScoutTab, string, number | null][])
    : []),
]);

const shownTab = computed(() =>
  state.value.tab === "profile" && !hasPlayerNames.value
    ? "teams"
    : state.value.tab,
);

const teamSummary = computed(() => summaryOf(scout.shown.value));

const limit = ref(50);
watch(
  () => scout.games.value.length === 0,
  () => {
    limit.value = 50;
  },
);
watch(
  () => state.value.search,
  () => {
    editingSearch.value = false;
  },
);

const title = computed(() =>
  state.value.search
    ? searchLabel(state.value.search, scout.formatName)
    : "Replay Scouter",
);

const oldest = computed(() => {
  const time = scout.oldestTime.value;
  return time > 0
    ? new Date(time * 1000).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "";
});

const repeatedCount = computed(
  () => scout.allTeams.value.filter((use) => use.games.length > 1).length,
);

const activeFilterChips = computed<FilterChip[]>(() => {
  const refine = state.value.refine;
  const chips: FilterChip[] = [];

  if (refine.text.trim()) {
    chips.push({
      id: `q:${refine.text}`,
      kind: "Search",
      label: refine.text.trim(),
      remove: () => scout.refine({ text: "" }),
    });
  }
  for (const format of refine.formats) {
    chips.push({
      id: `fmt:${format}`,
      kind: "Format",
      label: scout.shortFormat(format.replace(/^-/, "")),
      exclude: format.startsWith("-"),
      remove: () =>
        scout.refine({
          formats: refine.formats.filter((other) => other !== format),
        }),
    });
  }
  for (const player of refine.players) {
    chips.push({
      id: `pl:${player}`,
      kind: "Player",
      label: player,
      remove: () =>
        scout.refine({
          players: refine.players.filter((other) => other !== player),
        }),
    });
  }
  for (const entry of refine.opponents) {
    const exclude = entry.startsWith("-");
    chips.push({
      id: `opp:${entry}`,
      // struck through when left out, like the Team has chips
      kind: "vs",
      label: exclude ? entry.slice(1) : entry,
      exclude,
      remove: () =>
        scout.refine({
          opponents: refine.opponents.filter((other) => other !== entry),
        }),
    });
  }
  for (const [groupIndex, group] of refine.has.entries()) {
    for (const [index, condition] of group.entries()) {
      chips.push({
        id: `has:${groupIndex}:${index}:${conditionText(condition)}`,
        kind: condition.kind === "pokemon" ? "Has" : kindLabels[condition.kind],
        label: condition.on
          ? `${condition.name} on ${condition.on}`
          : condition.name,
        exclude: condition.exclude,
        remove: () =>
          scout.refine({
            has: withoutCondition(refine.has, groupIndex, index),
          }),
      });
    }
  }
  for (const [groupIndex, group] of refine.against.entries()) {
    for (const [index, condition] of group.entries()) {
      chips.push({
        id: `vs:${groupIndex}:${index}:${conditionText(condition)}`,
        kind:
          condition.kind === "pokemon"
            ? "Against"
            : `Against ${kindLabels[condition.kind]}`,
        label: condition.on
          ? `${condition.name} on ${condition.on}`
          : condition.name,
        exclude: condition.exclude,
        remove: () =>
          scout.refine({
            against: withoutCondition(refine.against, groupIndex, index),
          }),
      });
    }
  }
  if (refine.outcome !== "any") {
    chips.push({
      id: `res:${refine.outcome}`,
      kind: "Result",
      label: refine.outcome === "won" ? "Won" : "Lost",
      remove: () => scout.refine({ outcome: "any" }),
    });
  }
  if (refine.ended !== "any") {
    chips.push({
      id: `end:${refine.ended}`,
      kind: "Ended",
      label: refine.ended,
      remove: () => scout.refine({ ended: "any" }),
    });
  }
  if (refine.rated !== "any") {
    chips.push({
      id: `rated:${refine.rated}`,
      kind: "Ladder",
      label: refine.rated === "rated" ? "Rated" : "Unrated",
      remove: () => scout.refine({ rated: "any" }),
    });
  }
  if (refine.source !== "any") {
    chips.push({
      id: `src:${refine.source}`,
      kind: "Server",
      label: refine.source === "smogtours" ? "SmogTours" : "Showdown",
      remove: () => scout.refine({ source: "any" }),
    });
  }
  if (refine.minRating > 0) {
    chips.push({
      id: `minr:${refine.minRating}`,
      kind: "ELO",
      label: `${refine.minRating}+`,
      remove: () => scout.refine({ minRating: 0 }),
    });
  }
  if (refine.month) {
    chips.push({
      id: `mo:${refine.month}`,
      kind: "Month",
      label: refine.month,
      remove: () => scout.refine({ month: "" }),
    });
  }
  return chips;
});

// a searched name that is a known tournament Player links to their Tournament Games (with stale-request guard)
const tournamentPlayer = ref("");
const tournamentKey = ref("");
const tournamentLink = computed(() =>
  tournamentKey.value
    ? { path: "/tournamentTeams", query: { p: tournamentKey.value } }
    : null,
);
let playerLookupId = 0;
watch(
  () => state.value.search?.names.join(",") ?? "",
  async (joined) => {
    const currentLookup = ++playerLookupId;
    tournamentKey.value = "";
    tournamentPlayer.value = "";
    const names = joined
      .split(",")
      .map((name) => toId(name))
      .filter(Boolean);
    if (names.length === 0) {
      return;
    }
    try {
      const players = buildPlayers(await loadPlayers());
      if (currentLookup !== playerLookupId) {
        return;
      }
      for (const player of players.values()) {
        if (
          names.includes(player.key) ||
          player.alts.some((alt) => names.includes(toId(alt)))
        ) {
          tournamentKey.value = player.key;
          tournamentPlayer.value = player.name;
          return;
        }
      }
    } catch {
      // no Tournament data: no link
    }
  },
  { immediate: true },
);

const classicQuery = computed(() =>
  toClassicQuery(state.value.search, state.value.refine),
);
const classicHref = computed(
  () => router.resolve({ path: "/scouter", query: classicQuery.value }).href,
);
const toClassic = () => {
  rememberViewChoice("classic");
  void router.push({ path: "/scouter", query: classicQuery.value });
};
</script>
