<template>
  <div class="tt sv">
    <!-- Top Dump Picker Card -->
    <header class="tt-card sv-querybar">
      <div class="sv-querytop">
        <div class="sv-queryid">
          <h2>{{ heading }}</h2>
          <span v-if="loadedTeams.length > 0" class="tt-muted tt-small">
            {{ formatCount(filtered.length) }}
            {{ filtered.length === 1 ? "Team" : "Teams" }}
            <template v-if="filterCount > 0">
              of {{ formatCount(loadedTeams.length) }}</template
            >
          </span>
        </div>
        <div class="sv-queryactions tt-small">
          <span class="tt-muted sv-querylinks">
            <RouterLink to="/smogonDumpClassic">Classic view</RouterLink>
          </span>
        </div>
      </div>

      <!-- Format / Dump Picker -->
      <div class="tt-stack" style="gap: 8px">
        <div class="tt-line">
          <div
            v-if="state.dumps.length > 0"
            class="tt-chips"
            style="flex: 0 1 auto"
          >
            <span
              v-for="dump in state.dumps"
              :key="dump"
              class="tt-chip text on"
            >
              <b>{{ dumpLabel(dump) }}</b>
              <button
                type="button"
                :aria-label="`Remove ${dumpLabel(dump)}`"
                @click="removeDump(dump)"
              >
                ×
              </button>
            </span>
          </div>
          <div style="flex: 1 1 220px; min-width: 180px">
            <SuggestInput
              id="sd-dump-picker"
              placeholder="Add a Smogon Team Dump (e.g. gen9championsou, gen9ou)…"
              :options="dumpOptions"
              @pick="(pick) => addDump(pick.value)"
            />
          </div>
        </div>
        <div v-if="quickDumps.length > 0" class="tt-chips">
          <span class="tt-label" style="margin-right: 4px">Popular:</span>
          <button
            v-for="dump in quickDumps"
            :key="dump"
            type="button"
            class="tt-chip text"
            :class="{ on: state.dumps.includes(dump) }"
            :aria-pressed="state.dumps.includes(dump)"
            @click="toggleDump(dump)"
          >
            {{ dumpLabel(dump) }}
          </button>
        </div>
      </div>
    </header>

    <div v-if="failure" class="tt-note error" role="alert">
      Could not load Smogon Team Dump: {{ failure }}.
    </div>
    <div v-else-if="state.dumps.length === 0 && !loadingList" class="tt-note">
      Pick one or more Formats above to browse complete Showdown teams scraped
      from Smogon, with instant Pokémon/move filters and usage statistics.
    </div>

    <div v-else class="tt-layout">
      <!-- Left Sidebar Filters -->
      <aside>
        <details class="tt-filters" :open="wide || expanded" @toggle="onToggle">
          <summary>Filters ({{ filterCount }} set)</summary>
          <div class="sv-fgrid">
            <div class="tt-field">
              <label class="tt-label" for="sd-quick">Quick filter</label>
              <input
                id="sd-quick"
                class="tt-text"
                :value="quickText"
                placeholder="kingambit, stealth rock, -stall…"
                autocomplete="off"
                @input="onQuickInput"
              />
            </div>

            <ConditionPicker
              id="sd-has"
              label="Team has"
              which="has"
              :groups="state.has"
              :vocabulary="vocabulary"
              :carriers-of="carriersFor"
              @update="(has) => update({ has })"
            />

            <div class="tt-field">
              <label class="tt-label" for="sd-author">Posted by</label>
              <div v-if="state.author" class="tt-chips">
                <span class="tt-chip text on">
                  {{ state.author }}
                  <button
                    type="button"
                    :aria-label="`Remove author ${state.author}`"
                    @click="update({ author: '' })"
                  >
                    ×
                  </button>
                </span>
              </div>
              <SuggestInput
                v-else
                id="sd-author"
                free-text
                :model-value="state.author"
                placeholder="Any Smogon user"
                :options="authorOptions"
                @update:model-value="onAuthorTyped"
                @submit="(value) => update({ author: value.trim() })"
                @pick="(pick) => update({ author: pick.value })"
              />
            </div>

            <div class="tt-field">
              <span class="tt-label">Minimum Likes</span>
              <div class="tt-chips">
                <button
                  v-for="stop in likeStops"
                  :key="stop"
                  type="button"
                  class="tt-chip text"
                  :class="{ on: state.minLikes === stop }"
                  :aria-pressed="state.minLikes === stop"
                  @click="update({ minLikes: stop })"
                >
                  {{ stop === 0 ? "Any" : `${stop}+` }}
                </button>
              </div>
            </div>

            <div class="tt-field">
              <span class="tt-label">Minimum Score</span>
              <div class="tt-chips">
                <button
                  v-for="stop in scoreStops"
                  :key="stop"
                  type="button"
                  class="tt-chip text"
                  :class="{ on: state.minScore === stop }"
                  :aria-pressed="state.minScore === stop"
                  @click="update({ minScore: stop })"
                >
                  {{ stop === 0 ? "Any" : `${stop}+` }}
                </button>
              </div>
            </div>

            <label
              v-if="hasRmt"
              class="tt-small sv-switchline"
              style="cursor: pointer"
            >
              <input
                type="checkbox"
                :checked="state.rmtOnly"
                @change="update({ rmtOnly: !state.rmtOnly })"
              />
              RMT posts only
            </label>

            <button
              v-if="filterCount > 0"
              type="button"
              class="tt-btn link"
              style="justify-self: start"
              @click="clearFilters"
            >
              Clear filters
            </button>
          </div>
        </details>
      </aside>

      <!-- Right Workspace -->
      <section style="min-width: 0">
        <div class="tt-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            :aria-selected="state.tab === 'teams'"
            :class="{ on: state.tab === 'teams' }"
            @click="update({ tab: 'teams' })"
          >
            Teams
            <span class="tt-muted tt-small"
              >({{ formatCount(filtered.length) }})</span
            >
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="state.tab === 'stats'"
            :class="{ on: state.tab === 'stats' }"
            @click="update({ tab: 'stats' })"
          >
            Stats
          </button>
        </div>

        <ActiveFiltersBar :chips="activeFilterChips" @clear="clearFilters" />

        <div v-if="loadingTeams" class="tt-note">Loading teams…</div>

        <!-- TEAMS TAB -->
        <div
          v-else-if="state.tab === 'teams'"
          class="tt-stack"
          style="gap: 10px"
        >
          <div class="tt-line">
            <div class="tt-seg" role="group" aria-label="Show the Teams as">
              <button
                v-for="[value, label] in representations"
                :key="value"
                type="button"
                :class="{ on: state.as === value }"
                @click="update({ as: value })"
              >
                {{ label }}
              </button>
            </div>
            <button
              v-if="state.as === 'list' && sorted.length > 0"
              type="button"
              class="tt-btn"
              :aria-pressed="showAllSets"
              @click="toggleShowAllSets"
            >
              {{ showAllSets ? "Compact list" : "Show sets" }}
            </button>
            <button
              v-if="state.as === 'text' || state.as === 'json'"
              type="button"
              class="tt-btn"
              @click="
                copy('export', state.as === 'text' ? exportText : exportJson)
              "
            >
              {{ copiedKey === "export" ? "Copied ✓" : "Copy" }}
            </button>
            <span class="tt-line">
              <label class="tt-label" for="sd-sort">Sort by</label>
              <select
                id="sd-sort"
                :value="state.sort"
                @change="
                  update({
                    sort: ($event.target as HTMLSelectElement)
                      .value as DumpSortKey,
                    reversed: false,
                  })
                "
              >
                <option
                  v-for="entry in dumpSortKeys"
                  :key="entry.key"
                  :value="entry.key"
                >
                  {{ entry.label }}
                </option>
              </select>
              <button
                type="button"
                class="tt-btn"
                :aria-pressed="state.reversed"
                @click="update({ reversed: !state.reversed })"
              >
                {{ state.reversed ? "↑" : "↓" }} {{ sortDirection }}
              </button>
            </span>
          </div>

          <div v-if="sorted.length === 0" class="tt-note">
            No Teams fit the filters.
            <button
              v-if="filterCount > 0"
              type="button"
              class="tt-btn link"
              @click="clearFilters"
            >
              Clear filters
            </button>
          </div>

          <template v-else-if="state.as === 'list'">
            <div
              v-for="entry in shownTeams"
              :key="entry.key"
              class="tt-teamrow"
              :class="{ open: isOpen(entry.key) }"
            >
              <div
                class="tt-teamhead"
                role="button"
                tabindex="0"
                :aria-expanded="isOpen(entry.key)"
                @click="toggleOpen(entry.key)"
                @keydown.enter="toggleOpen(entry.key)"
                @keydown.space.prevent="toggleOpen(entry.key)"
              >
                <TeamIcons :team="entry.team" :highlight="highlight" />
                <div class="tt-teammeta">
                  <span class="tt-pill official"
                    >{{ formatScore(entry.score) }} score</span
                  >
                  <span class="tt-pill team">{{ entry.likes }} likes</span>
                  <span v-if="entry.rmt" class="tt-pill ladder">RMT</span>
                  <span class="tt-pill">{{
                    shortenFormatName(formatName(entry.formatId))
                  }}</span>
                  <span class="tt-muted tt-small">
                    <b v-if="entry.title">{{ entry.title }} · </b>by
                    {{ entry.author }}
                    <template v-if="entry.postDate">
                      · {{ formatPostDate(entry.postDate) }}</template
                    >
                  </span>
                </div>
                <div class="tt-teamactions" @click.stop>
                  <a
                    v-if="entry.url"
                    class="tt-small"
                    :href="entry.url"
                    target="_blank"
                    rel="noopener"
                    >Post ↗</a
                  >
                  <button
                    type="button"
                    class="tt-btn tt-small"
                    title="Copy complete Showdown paste (with EVs, Natures & IVs)"
                    @click="copy(entry.key, entry.rawPaste)"
                  >
                    {{ copiedKey === entry.key ? "Copied ✓" : "Copy paste" }}
                  </button>
                  <button
                    type="button"
                    class="tt-btn link tt-chev"
                    :aria-label="
                      isOpen(entry.key) ? 'Collapse Team' : 'Expand Team'
                    "
                    @click="toggleOpen(entry.key)"
                  >
                    {{ isOpen(entry.key) ? "▴" : "▾" }}
                  </button>
                </div>
              </div>
              <div v-if="isOpen(entry.key)" class="tt-teambody">
                <div class="tt-two">
                  <div>
                    <div class="tt-label" style="margin-bottom: 4px">
                      Complete Sets
                    </div>
                    <div class="tt-sets">
                      <div
                        v-for="(mon, monIndex) in entry.fullPokemon"
                        :key="monIndex"
                        class="tt-set"
                      >
                        <IconRenderer
                          class="tt-pi"
                          :class="
                            highlight.get(toId(mon.formName || mon.name || ''))
                          "
                          :name="mon.formName || mon.name || ''"
                        />
                        <div>
                          <b>{{ mon.formName || mon.name }}</b>
                          <template v-if="mon.item">
                            @ <ItemRenderer class="it" :name="mon.item" />
                            {{ mon.item }}
                          </template>
                          <span v-if="mon.ability" class="tt-muted">
                            · {{ mon.ability }}</span
                          >
                          <template
                            v-if="mon.teraType && allowsTera(entry.formatId)"
                          >
                            {{ " "
                            }}<span class="tt-pill"
                              >Tera {{ mon.teraType }}</span
                            >
                          </template>
                          <div
                            v-if="mon.evs || mon.nature"
                            class="tt-small tt-muted"
                          >
                            {{ formatBuildLine(mon) }}
                          </div>
                          <div class="mv">
                            {{ (mon.moves ?? []).join(" · ") }}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="tt-stack" style="gap: 8px; align-content: start">
                    <div class="tt-label">Showdown Paste</div>
                    <textarea
                      readonly
                      rows="14"
                      aria-label="Complete Showdown team paste"
                      :value="entry.rawPaste"
                    />
                    <div class="tt-line">
                      <button
                        type="button"
                        class="tt-btn"
                        @click="copy(`body-${entry.key}`, entry.rawPaste)"
                      >
                        {{
                          copiedKey === `body-${entry.key}`
                            ? "Copied ✓"
                            : "Copy Showdown paste"
                        }}
                      </button>
                      <a
                        v-if="entry.url"
                        class="tt-small"
                        :href="entry.url"
                        target="_blank"
                        rel="noopener"
                        >View Smogon post ↗</a
                      >
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div v-if="shown < sorted.length" class="tt-line">
              <button type="button" class="tt-btn" @click="shown += 30">
                Show {{ Math.min(30, sorted.length - shown) }} more
              </button>
              <button
                v-if="sorted.length <= 300"
                type="button"
                class="tt-btn"
                @click="shown = sorted.length"
              >
                Show all {{ formatCount(sorted.length) }}
              </button>
              <button
                v-else-if="sorted.length - shown > 30"
                type="button"
                class="tt-btn"
                @click="shown = Math.min(sorted.length, shown + 100)"
              >
                Show 100 more ({{ formatCount(sorted.length - shown) }} left)
              </button>
            </div>
          </template>

          <textarea
            v-else-if="state.as === 'text'"
            readonly
            rows="30"
            aria-label="Teams as text"
            :value="exportText"
          />

          <textarea
            v-else
            readonly
            rows="30"
            aria-label="Teams as JSON"
            :value="exportJson"
          />
        </div>

        <!-- STATS TAB (Shared StatsTab, Win % cleanly hidden!) -->
        <StatsTab
          v-else
          :sides="filteredSides"
          :format="state.statsFormat"
          :table="state.statsTable"
          :format-name="formatName"
          @update:format="(statsFormat) => update({ statsFormat })"
          @update:table="(statsTable) => update({ statsTable })"
          @require="requireFromStats"
        />
      </section>
    </div>

    <UndoToast :text="toast?.text" @undo="undo" @dismiss="toast = null" />
  </div>
</template>

<script setup lang="ts">
import "@/assets/tournament-teams.css";
import "@/assets/scouter.css";
import formats from "virtual:formats";
import type { Pokemon as ApiPokemon } from "@/api";
import type { FilterChip } from "@/components/Tournament/ActiveFiltersBar.vue";
import { statsContextKey } from "@/components/Tournament/scouting";
import {
  countDumpFilters,
  dumpSortKeys,
  dumpTextExport,
  fetchDumpList,
  fetchDumpTeams,
  filterDumpTeams,
  parseDumpState,
  sortDumpTeams,
  toDumpQuery,
  type DumpSortKey,
  type DumpState,
  type DumpTeam,
} from "@/dump/dump";
import useEmitter from "@/plugins/emitter";
import {
  conditionText,
  kindLabels,
  withConditionsInAll,
  withoutCondition,
  type Condition,
  type TeamsAs,
} from "@/tournament/filter";
import {
  formatCount,
  formatSearchIds,
  shortenFormatName,
  toId,
} from "@/tournament/model";
import { carriersOf, vocabularyOf } from "@/tournament/statistics";
import type { Suggestion } from "@/tournament/suggestions";
import type { Highlight } from "@/tournament/useTournamentView";
import { allowsTera } from "@/util/formats";
import { withOrWithout } from "@/util/leaveOut";
import { statsTableToText } from "@/util/textHelper";

provide(statsContextKey, {
  unit: "Teams",
  hideWinRate: true,
  hideTournamentKpis: true,
});

const route = useRoute();
const router = useRouter();
const emitter = useEmitter();

const knownFormats = new Map(formats.map((format) => [format.id, format.name]));
const formatName = (id: string) => knownFormats.get(id) ?? id;
const dumpLabel = (fileName: string) => {
  const id = toId(fileName.replace(/\.json$/i, ""));
  return shortenFormatName(formatName(id));
};

const state = computed<DumpState>(() => parseDumpState(route.query));

const toast = ref<{ text: string; undo: Record<string, string> } | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | undefined;

// The list and the search box write the address late. By then the visitor may have opened another page: its
// address isn't ours to change, and writing ours while that page still loads would call the visitor back.
let left = false;
onUnmounted(
  router.beforeEach((to) => {
    left = to.path !== "/smogonDump";
  }),
);

const update = (
  patch: Partial<DumpState>,
  undoText?: string,
  replace = false,
) => {
  if (left) {
    return;
  }
  const before = toDumpQuery(state.value);
  const next = { ...state.value, ...patch };
  const query = toDumpQuery(next);
  void (replace ? router.replace({ query }) : router.push({ query }));
  clearTimeout(toastTimer);
  if (undoText) {
    toast.value = { text: undoText, undo: before };
    toastTimer = setTimeout(() => {
      toast.value = null;
    }, 8000);
  } else {
    toast.value = null;
  }
};

const undo = () => {
  if (!toast.value) {
    return;
  }
  const previous = toast.value.undo;
  toast.value = null;
  void router.push({ query: previous });
};

// Available dumps list & loading
const availableDumps = ref<string[]>([]);
const loadingList = ref(true);
const loadingTeams = ref(false);
const failure = ref<string | null>(null);
const loadedTeams = shallowRef<DumpTeam[]>([]);

const preferredQuick = [
  "gen9championsou.json",
  "gen9championsuu.json",
  "gen9championsdoublesou.json",
  "gen9ou.json",
  "gen9uu.json",
  "gen9ubers.json",
  "gen9doublesou.json",
  "gen8ou.json",
  "gen7ou.json",
  "gen6ou.json",
  "gen5ou.json",
  "gen4ou.json",
  "gen3ou.json",
];

const quickDumps = computed(() => {
  const available = new Set(availableDumps.value);
  const picked = preferredQuick.filter((name) => available.has(name));
  const pickedSet = new Set(picked);
  const extraChampions = availableDumps.value.filter(
    (name) =>
      name.includes("champions") &&
      !name.includes("-box") &&
      !pickedSet.has(name),
  );
  const insertAt = picked.findIndex((name) => !name.includes("champions"));
  if (insertAt === -1) {
    return [...picked, ...extraChampions];
  }
  return [
    ...picked.slice(0, insertAt),
    ...extraChampions,
    ...picked.slice(insertAt),
  ];
});

onMounted(async () => {
  emitter.emit("asyncComponentLoading");
  try {
    availableDumps.value = await fetchDumpList();
    if (
      state.value.dumps.length === 0 &&
      availableDumps.value.includes("gen9ou.json")
    ) {
      update({ dumps: ["gen9ou.json"] }, undefined, true);
    }
  } catch (error) {
    failure.value = error instanceof Error ? error.message : String(error);
  } finally {
    loadingList.value = false;
    emitter.emit("asyncComponentLoaded");
  }
});

let loadCounter = 0;
watch(
  () => state.value.dumps.join(","),
  async (joined) => {
    const currentLoad = ++loadCounter;
    const dumps = joined ? joined.split(",") : [];
    if (dumps.length === 0) {
      loadedTeams.value = [];
      return;
    }
    loadingTeams.value = true;
    failure.value = null;
    emitter.emit("asyncComponentLoading");
    try {
      const lists = await Promise.all(dumps.map((id) => fetchDumpTeams(id)));
      if (currentLoad === loadCounter) {
        loadedTeams.value = lists.flat();
      }
    } catch (error) {
      if (currentLoad === loadCounter) {
        loadedTeams.value = [];
        failure.value = error instanceof Error ? error.message : String(error);
      }
    } finally {
      emitter.emit("asyncComponentLoaded");
      if (currentLoad === loadCounter) {
        loadingTeams.value = false;
      }
    }
  },
  { immediate: true },
);

const addDump = (id: string) => {
  if (!state.value.dumps.includes(id)) {
    update({ dumps: [...state.value.dumps, id] });
  }
};
const removeDump = (id: string) => {
  update({ dumps: state.value.dumps.filter((other) => other !== id) });
};
const toggleDump = (id: string) => {
  if (state.value.dumps.includes(id)) {
    removeDump(id);
  } else {
    addDump(id);
  }
};

const dumpOptions = (text: string): Suggestion[] => {
  const wanted = toId(text);
  return availableDumps.value
    .filter((file) => {
      if (state.value.dumps.includes(file)) {
        return false;
      }
      const id = toId(file.replace(/\.json$/i, ""));
      return (
        wanted === "" ||
        formatSearchIds(id, formatName(id)).some((text) =>
          text.includes(wanted),
        )
      );
    })
    .slice(0, 25)
    .map((file) => ({
      kind: "format",
      value: file,
      label: dumpLabel(file),
      detail: file.replace(/\.json$/i, ""),
    }));
};

// Filtering, vocabulary, sorting
const allSides = computed(() => loadedTeams.value.map((entry) => entry.side));
const vocabulary = computed(() => vocabularyOf(allSides.value));
const carriersFor = (pokemon: string[]) => carriersOf(allSides.value, pokemon);

const filtered = computed(() =>
  filterDumpTeams(loadedTeams.value, state.value),
);
const sorted = computed(() =>
  sortDumpTeams(filtered.value, state.value.sort, state.value.reversed),
);
const filteredSides = computed(() => filtered.value.map((entry) => entry.side));
const filterCount = computed(() => countDumpFilters(state.value));

const shown = ref(30);
watch(
  () => [filtered.value.length, state.value.sort, state.value.reversed],
  () => {
    shown.value = 30;
  },
);
const shownTeams = computed(() => sorted.value.slice(0, shown.value));

const highlight = computed<Highlight>(() => {
  const marks: Highlight = new Map();
  for (const condition of state.value.has.flat()) {
    if (!condition.exclude) {
      marks.set(toId(condition.on ?? condition.name), "has");
    }
  }
  return marks;
});

const hasRmt = computed(() => loadedTeams.value.some((entry) => entry.rmt));

const authorCounts = computed(() => {
  const counts = new Map<string, number>();
  for (const entry of loadedTeams.value) {
    counts.set(entry.author, (counts.get(entry.author) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
});

const authorOptions = (text: string): Suggestion[] => {
  const wanted = toId(text);
  return authorCounts.value
    .filter(([name]) => wanted === "" || toId(name).includes(wanted))
    .slice(0, 20)
    .map(([name, count]) => ({
      kind: "player",
      value: name,
      label: name,
      count,
    }));
};

const heading = computed(() => {
  if (state.value.dumps.length === 0) {
    return "Smogon Team Dump";
  }
  return state.value.dumps.length <= 3
    ? `Smogon Dump · ${state.value.dumps.map((dump) => dumpLabel(dump)).join(" + ")}`
    : `Smogon Dump · ${state.value.dumps.length} Formats`;
});

const representations: [TeamsAs, string][] = [
  ["list", "List"],
  ["text", "Text"],
  ["json", "JSON"],
];
const likeStops = [0, 5, 15, 30];
const scoreStops = [0, 1, 2, 5];

const sortDirection = computed(() => {
  const entry = dumpSortKeys.find((item) => item.key === state.value.sort);
  if (!entry) {
    return "";
  }
  return state.value.reversed ? entry.turned : entry.usual;
});

// Expandable team cards with "Show sets" toggle
const showSetsStorageKey = "smogonDump.showSets";
const readShowSets = () => {
  try {
    return localStorage.getItem(showSetsStorageKey) === "1";
  } catch {
    return false;
  }
};
const showAllSets = ref(readShowSets());
const toggleShowAllSets = () => {
  showAllSets.value = !showAllSets.value;
  try {
    localStorage.setItem(showSetsStorageKey, showAllSets.value ? "1" : "0");
  } catch {
    // ignore
  }
};

const openedKeys = shallowRef(new Set<string>());
const closedKeys = shallowRef(new Set<string>());
const isOpen = (key: string) =>
  showAllSets.value ? !closedKeys.value.has(key) : openedKeys.value.has(key);
const toggleOpen = (key: string) => {
  if (showAllSets.value) {
    const next = new Set(closedKeys.value);
    if (!next.delete(key)) {
      next.add(key);
    }
    closedKeys.value = next;
  } else {
    const next = new Set(openedKeys.value);
    if (!next.delete(key)) {
      next.add(key);
    }
    openedKeys.value = next;
  }
};

// Debounced inputs
const quickText = ref(state.value.text);
let quickTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => state.value.text,
  (value) => {
    if (value !== quickText.value.trim()) {
      quickText.value = value;
    }
  },
);
const onQuickInput = (event: Event) => {
  quickText.value = (event.target as HTMLInputElement).value;
  clearTimeout(quickTimer);
  quickTimer = setTimeout(() => {
    update({ text: quickText.value.trim() }, undefined, true);
  }, 180);
};

let authorTimer: ReturnType<typeof setTimeout> | undefined;
const onAuthorTyped = (value: string) => {
  clearTimeout(authorTimer);
  authorTimer = setTimeout(() => {
    update({ author: value.trim() }, undefined, true);
  }, 180);
};

// Mobile sidebar disclosure
const wide = useMediaQuery("(min-width: 901px)");
const expanded = ref(false);
const onToggle = (event: Event) => {
  if (!wide.value) {
    expanded.value = (event.target as HTMLDetailsElement).open;
  }
};

// Copy feedback
const copiedKey = ref<string | null>(null);
let copyTimer: ReturnType<typeof setTimeout> | undefined;
const copy = (key: string, value: string) => {
  navigator.clipboard?.writeText(value).catch(() => {});
  copiedKey.value = key;
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    if (copiedKey.value === key) {
      copiedKey.value = null;
    }
  }, 1600);
};

onBeforeUnmount(() => {
  clearTimeout(quickTimer);
  clearTimeout(authorTimer);
  clearTimeout(copyTimer);
  clearTimeout(toastTimer);
});

const exportText = computed(() =>
  state.value.as === "text" ? dumpTextExport(shownTeams.value) : "",
);
const exportJson = computed(() =>
  state.value.as === "json"
    ? JSON.stringify(
        shownTeams.value.map((entry) => ({
          format: formatName(entry.formatId),
          title: entry.title,
          author: entry.author,
          url: entry.url,
          score: entry.score,
          likes: entry.likes,
          pokemon: entry.fullPokemon,
        })),
      )
    : "",
);

const requireFromStats = (conditions: Condition[], about: string) => {
  update(
    {
      tab: "teams",
      has: withConditionsInAll(state.value.has, conditions),
    },
    `Showing Teams ${withOrWithout(conditions)} ${about}`,
  );
};

const clearFilters = () =>
  update(
    {
      text: "",
      has: [],
      author: "",
      rmtOnly: false,
      minScore: 0,
      minLikes: 0,
    },
    "Cleared filters",
  );

const activeFilterChips = computed<FilterChip[]>(() => {
  const current = state.value;
  const chips: FilterChip[] = [];
  if (current.text.trim()) {
    chips.push({
      id: `q:${current.text}`,
      kind: "Search",
      label: current.text.trim(),
      remove: () => update({ text: "" }),
    });
  }
  for (const [groupIndex, group] of current.has.entries()) {
    for (const [index, condition] of group.entries()) {
      chips.push({
        id: `has:${groupIndex}:${index}:${conditionText(condition)}`,
        kind: condition.kind === "pokemon" ? "Has" : kindLabels[condition.kind],
        label: condition.on
          ? `${condition.name} on ${condition.on}`
          : condition.name,
        exclude: condition.exclude,
        remove: () =>
          update({ has: withoutCondition(current.has, groupIndex, index) }),
      });
    }
  }
  if (current.author) {
    chips.push({
      id: `by:${current.author}`,
      kind: "Author",
      label: current.author,
      remove: () => update({ author: "" }),
    });
  }
  if (current.minLikes > 0) {
    chips.push({
      id: `minl:${current.minLikes}`,
      kind: "Likes",
      label: `${current.minLikes}+`,
      remove: () => update({ minLikes: 0 }),
    });
  }
  if (current.minScore > 0) {
    chips.push({
      id: `mins:${current.minScore}`,
      kind: "Score",
      label: `${current.minScore}+`,
      remove: () => update({ minScore: 0 }),
    });
  }
  if (current.rmtOnly) {
    chips.push({
      id: "rmt",
      label: "RMT only",
      remove: () => update({ rmtOnly: false }),
    });
  }
  return chips;
});

const formatScore = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);

const formatPostDate = (text: string) => {
  const timestamp = Date.parse(text);
  if (!Number.isFinite(timestamp)) {
    return text;
  }
  return new Date(timestamp).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatBuildLine = (mon: ApiPokemon) => {
  const parts: string[] = [];
  if (mon.evs) {
    const evsText = statsTableToText(mon.evs, 0);
    if (evsText) {
      parts.push(evsText);
    }
  }
  if (mon.nature) {
    parts.push(`${mon.nature} Nature`);
  }
  return parts.join(" · ");
};
</script>
