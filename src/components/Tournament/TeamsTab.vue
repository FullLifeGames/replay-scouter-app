<template>
  <div class="tt-stack" style="gap: 10px">
    <div class="tt-line">
      <div class="tt-seg" role="group" aria-label="Show the Teams as">
        <button
          v-for="[value, label] in representations"
          :key="value"
          type="button"
          :class="{ on: as === value }"
          @click="emit('update:as', value)"
        >
          {{ label }}
        </button>
      </div>
      <button
        v-if="as === 'list' && uses.length > 0"
        type="button"
        class="tt-btn"
        :aria-pressed="showAllSets"
        title="Show full movesets directly on every Team card (like Classic Visual view)"
        @click="toggleShowAllSets"
      >
        {{ showAllSets ? "Compact list" : "Show sets" }}
      </button>
      <button
        v-if="as === 'text' || as === 'json'"
        type="button"
        class="tt-btn"
        @click="copy('export', as === 'text' ? text : json)"
      >
        {{ copiedKey === "export" ? "Copied ✓" : "Copy" }}
      </button>
      <slot name="controls" />
      <span class="tt-muted tt-small">
        {{ formatCount(uses.length) }}
        {{ uses.length === 1 ? "Team" : "Teams" }}
        <template v-if="!hideGameCount">
          in {{ formatCount(gameCount) }} Games</template
        >. {{ rule }}
      </span>
    </div>

    <div v-if="uses.length === 0" class="tt-note">No Teams in this search.</div>

    <template v-else-if="as === 'list'">
      <div
        v-for="use in shownUses"
        :key="keyOf(use)"
        :data-team-key="keyOf(use)"
        class="tt-teamrow"
        :class="{ open: isOpen(use) }"
      >
        <div
          class="tt-teamhead"
          role="button"
          tabindex="0"
          :aria-expanded="isOpen(use)"
          @click="toggle(use)"
          @keydown.enter="toggle(use)"
          @keydown.space.prevent="toggle(use)"
        >
          <TeamIcons :team="use.team" :highlight="highlight" />
          <div class="tt-teammeta">
            <span v-if="!hideGameCount" class="tt-pill official">
              {{ use.sides.length }}
              {{ use.sides.length === 1 ? "Game" : "Games" }}
            </span>
            <span
              v-if="!hideWinRate && recordOf(use).decided > 0"
              class="tt-pill"
              :class="
                recordOf(use).won * 2 >= recordOf(use).decided ? 'team' : 'loss'
              "
            >
              {{ recordOf(use).won }}–{{ recordOf(use).lost }}
              <template v-if="recordOf(use).decided >= 2">
                ({{
                  Math.round((recordOf(use).won / recordOf(use).decided) * 100)
                }}%)</template
              >
            </span>
            <span
              v-if="use.sides[0]?.game.format"
              class="tt-pill"
              :title="formatName(use.sides[0].game.format)"
              >{{ shortFormat(use.sides[0].game.format) }}</span
            >
            <span
              v-if="byLead(use)"
              class="tt-pill"
              title="No Team Preview: the lead is part of the Team"
              >by lead</span
            >
            <span class="tt-muted tt-small">{{ summaryOf(use) }}</span>
          </div>
          <div class="tt-teamactions" @click.stop>
            <button
              type="button"
              class="tt-btn tt-small"
              title="Copy Team as Showdown text"
              @click="
                copy(
                  keyOf(use),
                  filled.get(keyOf(use)) ?? teamToText(apiTeamOf(use)),
                )
              "
            >
              {{ copiedKey === keyOf(use) ? "Copied ✓" : "Copy" }}
            </button>
            <button
              type="button"
              class="tt-btn link tt-chev"
              :aria-label="isOpen(use) ? 'Collapse Team' : 'Expand Team'"
              @click="toggle(use)"
            >
              {{ isOpen(use) ? "▴" : "▾" }}
            </button>
          </div>
        </div>
        <div v-if="isOpen(use)" class="tt-teambody">
          <div class="tt-two">
            <div>
              <div class="tt-label" style="margin-bottom: 4px">Sets</div>
              <TeamSets
                :team="use.team"
                :highlight="highlight"
                :format="use.sides[0]?.game.format"
                :move-counts="moveCounts ? moveCountMapOf(use) : undefined"
                :game-count="use.sides.length"
              />
            </div>
            <div class="tt-stack" style="gap: 10px">
              <div
                v-for="block in countsOf(use)"
                :key="block.label"
                :aria-label="block.label"
              >
                <div class="tt-label">{{ block.label }}</div>
                <div class="tt-kv">
                  <div v-for="[name, count] in block.rows" :key="name">
                    <span>{{ name }}</span><span class="tt-muted"
                      >{{ count }} of {{ block.of }}</span
                    >
                  </div>
                </div>
              </div>
              <slot name="detail" :use="use" />
              <div v-if="!hideReplays">
                <div class="tt-label">Games</div>
                <div class="tt-replays">
                  <div v-for="side in use.sides" :key="side.game.id">
                    <b :class="{ 'tt-wr good': side.won }">{{
                      side.alt || "?"
                    }}</b>
                    vs {{ side.opponent.alt || "?" }}
                    <span class="tt-muted"
                      >· {{ resultOf(side) }} · {{ whereOf(side) }}</span
                    >
                    <template v-if="!isLocalReplay(side.game.id)">
                      <a
                        :href="replayUrl(side.game.id)"
                        target="_blank"
                        rel="noopener"
                        >Replay ↗&#xFE0E;</a
                      >
                      <a
                        :href="getAnalyzeLink(replayUrl(side.game.id))"
                        target="_blank"
                        rel="noopener"
                        >Analyze ↗&#xFE0E;</a
                      >
                    </template>
                    <span v-else class="tt-muted"> · local file</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <textarea
            v-if="filled.has(keyOf(use))"
            readonly
            rows="14"
            aria-label="The Team with its build filled in"
            :value="filled.get(keyOf(use))"
          />
          <div class="tt-line">
            <button
              type="button"
              class="tt-btn"
              @click="
                copy(
                  `body-${keyOf(use)}`,
                  filled.get(keyOf(use)) ?? teamToText(apiTeamOf(use)),
                )
              "
            >
              {{
                copiedKey === `body-${keyOf(use)}` ? "Copied ✓" : "Copy as text"
              }}
            </button>
            <button
              v-if="canFill(use) && !filled.has(keyOf(use))"
              type="button"
              class="tt-btn"
              title="Completes the Sets with the closest builds of the Smogon Team Dump"
              @click="fill(use)"
            >
              Fill Build
            </button>
          </div>
        </div>
      </div>
    </template>

    <textarea
      v-else-if="as === 'text'"
      readonly
      rows="30"
      aria-label="Teams as text"
      :value="text"
    />

    <textarea
      v-else
      readonly
      rows="30"
      aria-label="Teams as JSON"
      :value="json"
    />

    <div v-if="shown < uses.length" class="tt-line">
      <button type="button" class="tt-btn" @click="shown += step">
        Show {{ Math.min(step, uses.length - shown) }} more
      </button>
      <button
        v-if="uses.length <= 300 || as !== 'list'"
        type="button"
        class="tt-btn"
        @click="shown = uses.length"
      >
        Show all {{ formatCount(uses.length) }}
      </button>
      <button
        v-else-if="uses.length - shown > step"
        type="button"
        class="tt-btn"
        @click="shown = Math.min(uses.length, shown + 100)"
      >
        Show 100 more ({{ formatCount(uses.length - shown) }} left)
      </button>
      <span v-if="as !== 'list'" class="tt-muted tt-small"
        >The {{ as === "text" ? "text" : "JSON" }} holds the first
        {{ formatCount(shown) }} Teams.</span
      >
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Team as ApiTeam } from "@/api";
import useEmitter from "@/plugins/emitter";
import { isLocalReplay } from "@/scout/search";
import { teamsJson, teamsText, toApiTeam } from "@/tournament/export";
import type { SortKey, TeamsAs } from "@/tournament/filter";
import {
  dateOfDay,
  formatCount,
  replayUrl,
  shortenFormatName,
  type GameSide,
} from "@/tournament/model";
import {
  sortTeams,
  teamsOf,
  teamUseKey,
  type TeamUse,
} from "@/tournament/query";
import type { Highlight } from "@/tournament/useTournamentView";
import { getAnalyzeLink } from "@/util/dashboardHelper";
import { retrieveSmogonDumpEntry } from "@/util/dumpHelper";
import {
  adaptWithClosestMon,
  findMostSimilarPokemonWithTeams,
} from "@/util/similarityHelper";
import { teamToText } from "@/util/textHelper";

const expandedStorageKey = "scouter.teamsShowSets";

const properties = withDefaults(
  defineProps<{
    /** The sides of a search; each Team among them is shown once, with its Games. */
    sides: GameSide[];
    as: TeamsAs;
    sort: SortKey;
    reversed: boolean;
    /** The first line of the text export. */
    heading: string;
    formatName: (id: string) => string;
    highlight?: Highlight;
    step?: number;
    /** The Teams, when the page groups the sides itself; else the sides' Teams. */
    teams?: TeamUse[];
    /** What makes two sides one Team, for the line above the list. */
    rule?: string;
    /** Shows inline move observation ratios on multi-Game Teams. */
    moveCounts?: boolean;
    /** Auto-expands and scrolls to this Team key (e.g. when jumping from Profile). */
    focusedKey?: string | null;
    /** Hides Win–Loss pills (for datasets without battle outcomes, e.g. Smogon Dump). */
    hideWinRate?: boolean;
    /** Hides per-Team Game counts (for standalone pastes like Smogon Dump). */
    hideGameCount?: boolean;
    /** Hides the replay list inside expanded Teams (when the host renders its own `#detail` slot). */
    hideReplays?: boolean;
    /** Starts with sets expanded by default (e.g. Smogon Dump full pastes). */
    defaultExpanded?: boolean;
  }>(),
  {
    highlight: undefined,
    step: 30,
    teams: undefined,
    rule: "The same Pokémon in one thread are one Team.",
    moveCounts: false,
    focusedKey: null,
    hideWinRate: false,
    hideGameCount: false,
    hideReplays: false,
    defaultExpanded: false,
  },
);

const emit = defineEmits<{ "update:as": [value: TeamsAs] }>();

const emitter = useEmitter();

const representations: [TeamsAs, string][] = [
  ["list", "List"],
  ["text", "Text"],
  ["json", "JSON"],
];

const readShowSets = () => {
  if (properties.defaultExpanded) {
    return true;
  }
  try {
    return localStorage.getItem(expandedStorageKey) === "1";
  } catch {
    return false;
  }
};

const showAllSets = ref(readShowSets());
const toggleShowAllSets = () => {
  showAllSets.value = !showAllSets.value;
  try {
    localStorage.setItem(expandedStorageKey, showAllSets.value ? "1" : "0");
  } catch {
    // ignore storage errors
  }
};

const uses = computed(() =>
  sortTeams(
    properties.teams ?? teamsOf(properties.sides),
    properties.sort,
    properties.reversed,
    properties.formatName,
  ),
);
const gameCount = computed(
  () =>
    new Set(uses.value.flatMap((use) => use.sides.map((side) => side.game)))
      .size,
);

const shown = ref(properties.step);
watch(
  () => [properties.sides.length, properties.sort, properties.reversed],
  () => {
    shown.value = properties.step;
  },
);
const shownUses = computed(() => uses.value.slice(0, shown.value));

const keyOf = (use: TeamUse) => teamUseKey(use);
const shortFormat = (id: string) =>
  shortenFormatName(properties.formatName(id));

const apiTeamOf = (use: TeamUse) => toApiTeam(use, properties.formatName);
const apiTeams = computed<ApiTeam[]>(() =>
  shownUses.value.map((use) => apiTeamOf(use)),
);
const text = computed(() =>
  properties.as === "text" ? teamsText(properties.heading, apiTeams.value) : "",
);
const json = computed(() =>
  properties.as === "json" ? teamsJson(apiTeams.value) : "",
);

// Keyed by stable string team key so streaming updates and filter toggles never snap open cards shut
const openedKeys = shallowRef(new Set<string>());
const closedKeys = shallowRef(new Set<string>());

const isOpen = (use: TeamUse) => {
  const key = keyOf(use);
  return showAllSets.value
    ? !closedKeys.value.has(key)
    : openedKeys.value.has(key);
};

const toggle = (use: TeamUse) => {
  const key = keyOf(use);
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

watch(
  () => properties.focusedKey,
  (key) => {
    if (!key) {
      return;
    }
    const index = uses.value.findIndex((use) => keyOf(use) === key);
    if (index >= shown.value) {
      shown.value = index + 5;
    }
    const nextOpened = new Set(openedKeys.value);
    nextOpened.add(key);
    openedKeys.value = nextOpened;
    const nextClosed = new Set(closedKeys.value);
    nextClosed.delete(key);
    closedKeys.value = nextClosed;
  },
  { immediate: true },
);

const recordOf = (use: TeamUse) => {
  let won = 0;
  let lost = 0;
  for (const side of use.sides) {
    if (side.won) {
      won++;
    } else if (side.opponent.won) {
      lost++;
    }
  }
  return { won, lost, decided: won + lost };
};

const resultOf = (side: GameSide) => {
  if (side.won) {
    return "won";
  }
  return side.opponent.won ? "lost" : "no winner";
};

/** Round and day of the Game; the Tournament is in the Team's own line. */
const whereOf = (side: GameSide) => {
  const { thread, day } = side.game.match;
  return [thread?.round ?? "", dateOfDay(day)]
    .filter((part) => part !== "")
    .join(", ");
};

const summaryOf = (use: TeamUse) => {
  const names = [
    ...new Set(use.sides.map((side) => side.player?.name ?? side.alt)),
  ].filter((name) => name !== "");
  const who =
    names.length > 3
      ? `${names.slice(0, 3).join(", ")} +${names.length - 3}`
      : names.join(", ");
  const thread = use.sides[0]?.game.match.thread;
  let latestDay = -1;
  for (const side of use.sides) {
    if (side.game.match.day > latestDay) {
      latestDay = side.game.match.day;
    }
  }
  return [who, thread?.tournament.name ?? "", dateOfDay(latestDay)]
    .filter((part) => part !== "")
    .join(" · ");
};

/** The Team's Games had no Team Preview, so its lead is part of it. */
const byLead = (use: TeamUse) =>
  use.sides.some((side) => side.game.details?.teamPreview === false);

/** Counted entries, most first. */
const counted = (values: string[]): [string, number][] => {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};

/** Per-Pokémon move frequencies across the Team's Games, displayed inline inside `TeamSets`. */
const moveCountMapOf = (use: TeamUse) => {
  const byPokemon = new Map<string, Map<string, number>>();
  for (const side of use.sides) {
    for (const mon of side.team?.pokemon ?? []) {
      let counts = byPokemon.get(mon.name);
      if (!counts) {
        counts = new Map();
        byPokemon.set(mon.name, counts);
      }
      for (const move of mon.moves) {
        counts.set(move, (counts.get(move) ?? 0) + 1);
      }
    }
  }
  return byPokemon;
};

/** Leads and Tera with the number of the Team's Games that showed them, where the replays were read for them. */
const countsOf = (use: TeamUse) => {
  const read = use.sides.filter((side) => side.details);
  const blocks = [
    {
      label: "Leads",
      of: read.length,
      rows: counted(
        read.flatMap((side) => {
          const leads = side.details?.leads ?? [];
          return leads.length > 0 ? [leads.join(" + ")] : [];
        }),
      ),
    },
    {
      label: "Tera",
      of: read.length,
      rows: counted(
        read.flatMap((side) => {
          const tera = side.details?.tera;
          return tera ? [`${tera.pokemon} → ${tera.type}`] : [];
        }),
      ),
    },
  ];
  return blocks.filter((block) => block.rows.length > 0);
};

const copiedKey = ref<string | null>(null);
let copyTimer: ReturnType<typeof setTimeout> | undefined;
onBeforeUnmount(() => clearTimeout(copyTimer));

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

// "Fill Build": the Sets completed with the closest builds of the Smogon Team Dump
const filled = shallowRef(new Map<string, string>());
const canFill = (use: TeamUse) =>
  !properties.hideReplays &&
  (use.sides[0]?.game.format.includes("gen") ?? false);
const fill = async (use: TeamUse) => {
  const key = keyOf(use);
  emitter.emit("asyncComponentLoading");
  try {
    const [dumpTeams] = await retrieveSmogonDumpEntry(
      `${use.sides[0].game.format}.json`,
    );
    const team = apiTeamOf(use);
    for (const mon of team.pokemon ?? []) {
      const closest = findMostSimilarPokemonWithTeams(mon, dumpTeams);
      if (closest) {
        adaptWithClosestMon(mon, closest);
      }
    }
    team.complete = true;
    filled.value = new Map(filled.value).set(key, teamToText(team));
  } catch {
    filled.value = new Map(filled.value).set(
      key,
      "The Smogon Team Dump has no builds for this Format.",
    );
  } finally {
    emitter.emit("asyncComponentLoaded");
  }
};
</script>
