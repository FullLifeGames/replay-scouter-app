<template>
  <div class="tt sv">
    <ScoutStart v-if="!state.search" :scout="scout" />
    <template v-else>
      <div style="margin-bottom: 16px">
        <ScoutSearchBox :scout="scout" />
      </div>
      <div class="tt-layout">
        <aside><ScoutFilters :scout="scout" /></aside>
        <section style="min-width: 0">
          <div class="tt-rhead">
            <h2>{{ title }}</h2>
            <span class="tt-muted">
              {{ formatCount(scout.games.value.length) }}
              {{ scout.games.value.length === 1 ? "Game" : "Games" }}
              <template v-if="scout.refinements.value > 0">
                of {{ formatCount(scout.replayCount.value) }} read</template
              >
              · {{ formatCount(scout.allTeams.value.length) }}
              {{ scout.allTeams.value.length === 1 ? "Team" : "Teams" }}
            </span>
            <span class="tt-muted tt-small" style="margin-left: auto">
              <RouterLink v-if="tournamentLink" :to="tournamentLink"
                >Tournament Games of {{ tournamentPlayer }}</RouterLink
              >
              <template v-if="tournamentLink"> · </template>
              <button type="button" class="tt-btn link" @click="scout.reset()">
                New search
              </button>
              ·
              <a :href="classicHref" @click.prevent="toClassic">Classic view</a>
            </span>
          </div>
          <div class="tt-tabs" role="tablist">
            <button
              v-for="[tab, label] in tabs"
              :key="tab"
              type="button"
              role="tab"
              :aria-selected="shownTab === tab"
              :class="{ on: shownTab === tab }"
              @click="scout.update({ tab })"
            >
              {{ label }}
            </button>
          </div>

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
            v-if="scout.replayCount.value > 0"
            class="tt-note"
            style="margin-bottom: 10px"
          >
            The newest {{ formatCount(scout.replayCount.value) }}
            {{ scout.replayCount.value === 1 ? "Game" : "Games" }}
            <template v-if="oldest">(back to {{ oldest }})</template>.
            <template v-if="scout.loading.value"> Reading more…</template>
            <template v-else-if="scout.more.value">
              <button
                type="button"
                class="tt-btn link"
                @click="scout.loadOlder()"
              >
                Load {{ scout.pageSize }} older
              </button>
              ·
              <button
                type="button"
                class="tt-btn link"
                @click="scout.loadAll()"
              >
                Load all
              </button>
            </template>
            <template v-else> That is all of them.</template>
          </div>
          <div
            v-else-if="!scout.loading.value && !scout.failure.value"
            class="tt-note"
          >
            Showdown has no public replays for this search.
          </div>

          <div v-if="shownTab === 'games'" class="tt-mlist">
            <div class="tt-line" style="margin-bottom: 4px">
              <SortControl
                :sort="state.sort"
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
              :highlight="scout.highlight.value"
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
          <TeamsTab
            v-else-if="shownTab === 'teams'"
            :sides="scout.sides.value"
            :teams="scout.teams.value"
            :as="state.teamsAs"
            :sort="state.sort"
            :reversed="state.reversed"
            :heading="title"
            :format-name="scout.formatName"
            :highlight="scout.highlight.value"
            rule="The same six Pokémon in a Format are one Team; in Games without Team Preview (Gen 1–4) the lead too."
            move-counts
            @update:as="(teamsAs) => scout.update({ teamsAs })"
          >
            <template #controls>
              <SortControl
                :sort="state.sort"
                :reversed="state.reversed"
                @update="(sort, reversed) => scout.update({ sort, reversed })"
              />
              <label class="tt-small sv-switchline">
                <input
                  type="checkbox"
                  :checked="state.repeated"
                  @change="scout.update({ repeated: !state.repeated })"
                />
                Only Teams brought more than once
                <span class="tt-muted">({{ repeatedCount }})</span>
              </label>
            </template>
          </TeamsTab>
          <ScoutProfile v-else-if="shownTab === 'profile'" :scout="scout" />
          <div v-else class="tt-stack">
            <ScoutSummary :games="scout.shown.value" />
            <StatsTab
              :sides="scout.sides.value"
              :format="state.statsFormat"
              :table="state.statsTable"
              :format-name="scout.formatName"
              @update:format="(statsFormat) => scout.update({ statsFormat })"
              @update:table="(statsTable) => scout.update({ statsTable })"
              @require="(conditions) => scout.require(conditions)"
            />
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import "@/assets/tournament-teams.css";
import "@/assets/scouter.css";
import { scoutingKey } from "@/components/Tournament/scouting";
import { rememberViewChoice, searchLabel, type ScoutTab } from "@/scout/search";
import { useScout } from "@/scout/useScout";
import { loadPlayers } from "@/tournament/files";
import { buildPlayers, formatCount, toId } from "@/tournament/model";

const scout = useScout();
provide(scoutingKey, true);
const state = scout.state;
const router = useRouter();

const single = computed(() => state.value.search?.names.length === 1);
const tabs = computed<[ScoutTab, string][]>(() => [
  ["games", "Games"],
  ["teams", "Teams"],
  ["stats", "Stats"],
  ...(single.value ? ([["profile", "Profile"]] as [ScoutTab, string][]) : []),
]);
const shownTab = computed(() =>
  state.value.tab === "profile" && !single.value ? "games" : state.value.tab,
);

const limit = ref(50);
watch(
  () => scout.games.value.length === 0,
  () => {
    limit.value = 50;
  },
);

const title = computed(() =>
  state.value.search
    ? searchLabel(state.value.search, scout.formatName)
    : "Replay Scouter",
);

const oldest = computed(() => {
  const times = scout.loaded.value.map((scouted) => scouted.game.time);
  return times.length > 0
    ? new Date(Math.min(...times) * 1000).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "";
});

const repeatedCount = computed(
  () => scout.allTeams.value.filter((use) => use.games.length > 1).length,
);

// a searched name that is a known tournament Player links to their Tournament Games
const tournamentPlayer = ref("");
const tournamentKey = ref("");
const tournamentLink = computed(() =>
  tournamentKey.value
    ? { path: "/tournamentTeams", query: { p: tournamentKey.value } }
    : null,
);
watch(
  () => state.value.search?.names.join(",") ?? "",
  async (joined) => {
    tournamentKey.value = "";
    const names = joined.split(",").map((name) => toId(name));
    if (names.length !== 1 || names[0] === "") {
      return;
    }
    try {
      const players = buildPlayers(await loadPlayers());
      for (const player of players.values()) {
        if (
          player.key === names[0] ||
          player.alts.some((alt) => toId(alt) === names[0])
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

const classicHref = computed(() => router.resolve({ path: "/scouter" }).href);
const toClassic = () => {
  rememberViewChoice("classic");
  void router.push({ path: "/scouter" });
};
</script>
