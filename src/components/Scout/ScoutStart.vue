<template>
  <div class="sv-start">
    <div>
      <h2>Scout a player's Teams</h2>
      <p class="tt-muted">
        Reads public replays straight from Showdown, newest first: the Teams of
        both sides, what each Pokémon showed and how each Game went. A private
        replay works with its full link, password included.
      </p>
    </div>
    <ScoutSearchBox
      id="sv-start-search"
      :scout="scout"
      big
      placeholder="Showdown names, e.g. soulwind (Enter adds one)"
    />
    <div class="sv-startgrid">
      <div class="tt-field sv-wide">
        <span class="tt-label">Formats</span>
        <div v-for="line in common" :key="line[0]" class="tt-chips">
          <button
            v-for="format in line"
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
          >or type any Format in the search box</span
        >
      </div>
      <div class="tt-field">
        <label class="tt-label" for="sv-start-opponent">Against</label>
        <input
          id="sv-start-opponent"
          class="tt-text"
          :value="scout.state.value.refine.opponent"
          placeholder="An opponent's name (optional)"
          @input="
            scout.refine({
              opponent: ($event.target as HTMLInputElement).value,
            })
          "
        />
      </div>
      <div class="tt-field">
        <span class="tt-label">Played between</span>
        <div class="sv-dates">
          <input
            v-model="draft.since"
            class="tt-text"
            type="date"
            aria-label="Played from"
          />
          <span class="tt-muted">and</span>
          <input
            v-model="draft.until"
            class="tt-text"
            type="date"
            aria-label="Played until"
          />
        </div>
      </div>
      <div class="tt-field">
        <span class="tt-label">Ladder</span>
        <div class="tt-seg">
          <button
            type="button"
            :class="{ on: scout.state.value.refine.rated === 'any' }"
            @click="scout.refine({ rated: 'any' })"
          >
            All Games
          </button>
          <button
            type="button"
            :class="{ on: scout.state.value.refine.rated === 'rated' }"
            @click="scout.refine({ rated: 'rated' })"
          >
            Rated only
          </button>
        </div>
      </div>
      <div class="tt-field sv-wide">
        <label class="tt-label" for="sv-start-replays">Or these replays</label>
        <textarea
          id="sv-start-replays"
          v-model="replays"
          rows="2"
          placeholder="Paste replay links, one per line (private replays with their password)"
        />
      </div>
    </div>
    <div v-if="scout.recent.value.length > 0">
      <div class="tt-label" style="margin: 6px 0 8px">Recent searches</div>
      <div class="sv-recent">
        <button
          v-for="entry in scout.recent.value"
          :key="entry.at"
          type="button"
          class="tt-card sv-recentcard"
          @click="scout.openRecent(entry)"
        >
          <b>{{ searchLabel(entry.search, scout.shortFormat) }}</b>
          <TeamIcons v-if="entry.team.length > 0" :team="teamOf(entry.team)" />
          <span class="tt-muted tt-small"
            >{{ ago(entry.at) }} · {{ formatCount(entry.games) }}
            {{ entry.games === 1 ? "Game" : "Games" }}</span
          >
        </button>
      </div>
    </div>
    <p class="tt-muted tt-small">
      Looking for the old page?
      <a :href="classicHref" @click.prevent="toClassic">Classic view</a>.
      Tournament Games are on
      <RouterLink to="/tournamentTeams">Tournament Teams</RouterLink>.
    </p>
  </div>
</template>

<script setup lang="ts">
import formats from "virtual:formats";
import { rememberViewChoice, searchLabel } from "@/scout/search";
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

/** The Formats most searched, as one-click chips, a line for each game. */
const wanted = [
  [
    "gen9ou",
    "gen9ubers",
    "gen9uu",
    "gen9ru",
    "gen9nu",
    "gen9pu",
    "gen9lc",
    "gen9doublesou",
    current("gen9vgc"),
    "gen9nationaldex",
    "gen9randombattle",
  ],
  [
    "gen9championsou",
    "gen9championsuu",
    "gen9championsdoublesou",
    current("gen9championsvgc"),
    current("gen9championsbss"),
    "gen9championsnationaldex",
    "gen9championsrandombattle",
  ],
  [
    "gen8ou",
    "gen7ou",
    "gen6ou",
    "gen5ou",
    "gen4ou",
    "gen3ou",
    "gen2ou",
    "gen1ou",
  ],
];
const known = new Set(formats.map((format) => format.id));
const common = wanted
  .map((line) => line.filter((id) => known.has(id)))
  .filter((line) => line.length > 0);

const toggleFormat = (format: string) => {
  const chosen = draft.value.formats;
  draft.value = {
    ...draft.value,
    formats: chosen.includes(format)
      ? chosen.filter((other) => other !== format)
      : [...chosen, format],
  };
};

const replays = ref(draft.value.replays.join("\n"));
watch(replays, (text) => {
  draft.value = { ...draft.value, replays: replayIdsIn(text) };
});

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
