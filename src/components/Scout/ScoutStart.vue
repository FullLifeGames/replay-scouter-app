<template>
  <div class="sv-start">
    <header class="sv-hero">
      <div class="sv-viewswitch" role="group" aria-label="Replay Scouter view">
        <span class="tt-muted tt-small">View</span>
        <div class="tt-seg tt-sub">
          <button type="button" class="on" aria-pressed="true">New</button>
          <button
            type="button"
            aria-pressed="false"
            title="The original Replay Scouter layout; you can switch back here anytime"
            @click="toClassic"
          >
            Classic
          </button>
        </div>
      </div>
      <h2>Scout a player's Teams</h2>
      <p class="tt-muted sv-subtitle">
        Reads public replays straight from Showdown in your browser and caches
        them locally for instant repeats. Search players, pick Formats, or paste
        replay links — including <code>psim.us/r/…</code> and private password
        links.
      </p>
    </header>

    <div class="tt-card sv-startbox">
      <ScoutSearchBox
        id="sv-start-search"
        :scout="scout"
        big
        placeholder="Showdown names, e.g. soulwind"
      />

      <div class="sv-fmtpicker">
        <div class="tt-line" style="justify-content: space-between">
          <div class="tt-line" style="gap: 8px">
            <span class="tt-label">Quick Formats</span>
            <span v-if="draft.formats.length > 0" class="tt-pill official">
              {{ draft.formats.length }} selected
            </span>
          </div>
          <div
            class="tt-seg tt-sub tt-scroll"
            role="group"
            aria-label="Format category"
          >
            <button
              v-for="group in formatGroups"
              :key="group.id"
              type="button"
              :class="{ on: activeGroup === group.id }"
              :aria-pressed="activeGroup === group.id"
              @click="activeGroup = group.id"
            >
              {{ group.label }}
            </button>
          </div>
        </div>
        <div class="tt-chips sv-fmtchips">
          <button
            v-for="format in visibleFormats"
            :key="format"
            type="button"
            class="tt-chip text"
            :class="{ on: draft.formats.includes(format) }"
            :aria-pressed="draft.formats.includes(format)"
            @click="toggleFormat(format)"
          >
            {{ scout.shortFormat(format) }}
          </button>
        </div>
        <span class="tt-muted tt-small"
          >Or type any Format id or name directly in the search box above</span
        >
      </div>

      <div class="sv-datebar">
        <div class="tt-line" style="gap: 10px">
          <span class="tt-label">Played between</span>
          <div class="sv-dates">
            <input
              id="sv-start-since"
              v-model="draft.since"
              name="since"
              class="tt-text"
              type="date"
              aria-label="Played from"
            />
            <span class="tt-muted tt-small">to</span>
            <input
              id="sv-start-until"
              v-model="draft.until"
              name="until"
              class="tt-text"
              type="date"
              aria-label="Played until"
            />
          </div>
        </div>
        <div class="tt-chips">
          <button
            v-for="preset in datePresets"
            :key="preset.label"
            type="button"
            class="tt-chip text"
            :class="{ on: isPresetActive(preset.days) }"
            @click="applyDatePreset(preset.days)"
          >
            {{ preset.label }}
          </button>
          <button
            v-if="draft.since || draft.until"
            type="button"
            class="tt-btn link tt-small"
            @click="clearDates"
          >
            Clear
          </button>
        </div>
      </div>
    </div>

    <div class="sv-sources">
      <div class="tt-card sv-sourcecard">
        <div class="sv-sourcehead">
          <label class="tt-label" for="sv-start-replays"
            >Paste replay links</label
          >
          <span class="tt-muted tt-small"
            >Public, <code>psim.us/r/…</code>, or private</span
          >
        </div>
        <textarea
          id="sv-start-replays"
          v-model="replaysText"
          rows="3"
          placeholder="Paste one or more Showdown replay URLs (private replays with their password)…"
        />
        <div
          v-if="draft.replays.length > 0"
          class="tt-line"
          style="justify-content: space-between"
        >
          <span class="tt-muted tt-small"
            >{{ draft.replays.length }}
            {{ draft.replays.length === 1 ? "replay" : "replays" }} queued</span
          >
          <button
            type="button"
            class="tt-btn primary tt-small"
            @click="scout.submit()"
          >
            Scout {{ draft.replays.length }}
            {{ draft.replays.length === 1 ? "replay" : "replays" }}
          </button>
        </div>
      </div>

      <div class="tt-card sv-sourcecard">
        <div class="sv-sourcehead">
          <label class="tt-label" for="sv-start-files"
            >Offline replay files</label
          >
          <span class="tt-muted tt-small">Parsed locally, never uploaded</span>
        </div>
        <div v-if="scout.filesGone.value" class="tt-note" role="status">
          This page held replay files from your computer. They are not kept, so
          open them again here.
        </div>
        <div v-if="scout.failure.value" class="tt-note error" role="alert">
          {{ scout.failure.value }}.
        </div>
        <label
          class="sv-dropzone"
          :class="{ dragging }"
          @dragover.prevent="dragging = true"
          @dragleave.prevent="dragging = false"
          @drop.prevent="onDrop"
        >
          <input
            id="sv-start-files"
            type="file"
            accept=".html,.htm,.log,.txt,.json"
            multiple
            class="sv-fileinput"
            @change="onFilePick"
          />
          <svg
            class="sv-dropicon"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <span class="sv-droptitle"
            >Drop replay files here or click to browse</span
          >
          <span class="tt-muted tt-small"
            >Supports <code>.html</code>, <code>.log</code>, <code>.txt</code>,
            and <code>.json</code> Showdown exports</span
          >
        </label>
      </div>
    </div>

    <div
      v-if="scout.recent.value.length > 0"
      class="tt-stack"
      style="gap: 10px"
    >
      <div class="tt-line" style="justify-content: space-between">
        <span class="tt-label">Recent searches</span>
        <button
          type="button"
          class="tt-btn link tt-small tt-muted"
          @click="scout.clearRecent()"
        >
          Clear history
        </button>
      </div>
      <div class="sv-recent">
        <div
          v-for="entry in scout.recent.value"
          :key="recentKeyOf(entry)"
          class="tt-card sv-recentcard"
          role="button"
          tabindex="0"
          @click="scout.openRecent(entry)"
          @keydown.enter="scout.openRecent(entry)"
          @keydown.space.prevent="scout.openRecent(entry)"
        >
          <div class="sv-recenthead">
            <b class="sv-recenttitle">{{
              searchLabel(entry.search, scout.shortFormat)
            }}</b>
            <span
              v-if="winRateOf(entry) !== null"
              class="tt-pill"
              :class="winRateOf(entry)! >= 50 ? 'team' : 'loss'"
            >
              {{ winRateOf(entry) }}% W
            </span>
            <button
              type="button"
              class="tt-btn link sv-recentremove"
              :aria-label="`Remove ${searchLabel(entry.search, scout.shortFormat)} from recent searches`"
              @click.stop="scout.removeRecent(entry.search)"
            >
              ×
            </button>
          </div>
          <TeamIcons v-if="entry.team.length > 0" :team="teamOf(entry.team)" />
          <span class="tt-muted tt-small"
            >{{ ago(entry.at) }} · {{ formatCount(entry.games) }}
            {{ entry.games === 1 ? "Game" : "Games" }}</span
          >
        </div>
      </div>
    </div>

    <nav class="sv-explore" aria-label="Other scouting tools">
      <RouterLink to="/tournamentTeams" class="tt-card sv-explorecard">
        <div class="sv-explorehead">
          <b>Tournament Teams</b>
          <span class="sv-arrow" aria-hidden="true">→</span>
        </div>
        <span class="tt-muted tt-small"
          >Browse Smogon tournament matches, player records, and metagame
          stats.</span
        >
      </RouterLink>
      <RouterLink to="/smogonDump" class="tt-card sv-explorecard">
        <div class="sv-explorehead">
          <b>Smogon Team Dump</b>
          <span class="sv-arrow" aria-hidden="true">→</span>
        </div>
        <span class="tt-muted tt-small"
          >Search complete Pokepastes with EVs, Natures, RMT posts, and usage
          stats.</span
        >
      </RouterLink>
      <a
        :href="classicHref"
        class="tt-card sv-explorecard"
        @click.prevent="toClassic"
      >
        <div class="sv-explorehead">
          <b>Classic View</b>
          <span class="sv-arrow" aria-hidden="true">→</span>
        </div>
        <span class="tt-muted tt-small"
          >Prefer the original Replay Scouter layout? Switch back anytime.</span
        >
      </a>
    </nav>
  </div>
</template>

<script setup lang="ts">
import formats from "virtual:formats";
import {
  rememberViewChoice,
  searchLabel,
  type RecentSearch,
} from "@/scout/search";
import { replayIdsIn } from "@/scout/showdown";
import type { ScoutView } from "@/scout/useScout";
import { buildTeam, formatCount } from "@/tournament/model";

const properties = defineProps<{ scout: ScoutView }>();

const router = useRouter();
const draft = properties.scout.draft;

/** The newest Format whose id starts so, best of one: Showdown lists the regulation of the moment first. */
const current = (start: string) =>
  formats.find(
    (format) => format.id.startsWith(start) && !format.id.endsWith("bo3"),
  )?.id ?? "";

const known = new Set(formats.map((format) => format.id));

const rawGroups = [
  {
    id: "sv",
    label: "Gen 9 SV",
    ids: [
      "gen9ou",
      "gen9ubers",
      "gen9uu",
      "gen9ru",
      "gen9nu",
      "gen9pu",
      "gen9lc",
      "gen9nationaldex",
      "gen9randombattle",
    ],
  },
  {
    id: "vgc",
    label: "VGC & Doubles",
    ids: [
      current("gen9vgc"),
      "gen9doublesou",
      current("gen9bss"),
      "gen9doublesubers",
      "gen9doublesuu",
    ],
  },
  {
    id: "champions",
    label: "Champions",
    ids: [
      "gen9championsou",
      "gen9championsuu",
      "gen9championsdoublesou",
      current("gen9championsvgc"),
      current("gen9championsbss"),
      "gen9championsnationaldex",
      "gen9championsrandombattle",
    ],
  },
  {
    id: "old",
    label: "Old Gens",
    ids: [
      "gen8ou",
      "gen7ou",
      "gen6ou",
      "gen5ou",
      "gen4ou",
      "gen3ou",
      "gen2ou",
      "gen1ou",
    ],
  },
];

const formatGroups = rawGroups
  .map((group) => ({
    ...group,
    ids: group.ids.filter((id) => id !== "" && known.has(id)),
  }))
  .filter((group) => group.ids.length > 0);

const activeGroup = ref(formatGroups[0]?.id ?? "sv");
const visibleFormats = computed(
  () => formatGroups.find((group) => group.id === activeGroup.value)?.ids ?? [],
);

const datePresets = [
  { label: "Last 30d", days: 30 },
  { label: "Last 6m", days: 180 },
  { label: "Last year", days: 365 },
];

const isoDaysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const isPresetActive = (days: number) =>
  draft.value.since === isoDaysAgo(days) && draft.value.until === "";

const applyDatePreset = (days: number) => {
  const target = isoDaysAgo(days);
  draft.value =
    draft.value.since === target && draft.value.until === ""
      ? { ...draft.value, since: "", until: "" }
      : { ...draft.value, since: target, until: "" };
};

const clearDates = () => {
  draft.value = { ...draft.value, since: "", until: "" };
};

const toggleFormat = (format: string) => {
  const chosen = draft.value.formats;
  draft.value = {
    ...draft.value,
    formats: chosen.includes(format)
      ? chosen.filter((other) => other !== format)
      : [...chosen, format],
  };
};

// Two-way sync between the bulk replay textarea and draft.replays chips in ScoutSearchBox
const replaysText = ref(draft.value.replays.join("\n"));
let syncingFromDraft = false;
watch(replaysText, (text) => {
  if (syncingFromDraft) {
    return;
  }
  const ids = replayIdsIn(text);
  if (ids.join(",") !== draft.value.replays.join(",")) {
    draft.value = { ...draft.value, replays: ids };
  }
});
watch(
  () => draft.value.replays,
  (ids) => {
    if (ids.join(",") !== replayIdsIn(replaysText.value).join(",")) {
      syncingFromDraft = true;
      replaysText.value = ids.join("\n");
      syncingFromDraft = false;
    }
  },
);

const dragging = ref(false);
const onDrop = (event: DragEvent) => {
  dragging.value = false;
  if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
    void properties.scout.importLocalFiles(event.dataTransfer.files);
  }
};
const onFilePick = (event: Event) => {
  const input = event.target as HTMLInputElement;
  if (input.files && input.files.length > 0) {
    void properties.scout.importLocalFiles(input.files);
    input.value = "";
  }
};

const recentKeyOf = (entry: RecentSearch) =>
  `${entry.at}:${entry.search.names.join(",")}:${entry.search.formats.join(",")}`;

const winRateOf = (entry: RecentSearch) => {
  const decided = (entry.won ?? 0) + (entry.lost ?? 0);
  return decided >= 2 ? Math.round(((entry.won ?? 0) / decided) * 100) : null;
};

const teamOf = (names: string[]) =>
  buildTeam(
    names.map((name) => ({
      name,
      item: null,
      ability: null,
      tera: null,
      moves: [],
      lead: false,
      otherNames: [],
    })),
  );

const ago = (at: number) => {
  const minutes = Math.round((Date.now() - at) / 60_000);
  if (minutes < 1) {
    return "just now";
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  }
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
};

const classicHref = computed(() => router.resolve({ path: "/scouter" }).href);
const toClassic = () => {
  rememberViewChoice("classic");
  void router.push({ path: "/scouter" });
};
</script>
