<template>
  <article
    class="tt-match sv-gamecard"
    :class="[
      { open },
      mine && scouted.result === 'won' ? 'sv-card-win' : '',
      mine && scouted.result === 'lost' ? 'sv-card-loss' : '',
    ]"
  >
    <div
      class="tt-mrow"
      role="button"
      tabindex="0"
      :aria-expanded="open"
      @click="open = !open"
      @keydown.enter="open = !open"
      @keydown.space.prevent="open = !open"
    >
      <div class="tt-side">
        <div class="tt-who">
          <b v-if="left.won" class="win">{{ left.alt }}</b>
          <span v-else>{{ left.alt }}</span>
          <span v-if="leadsOf(left)" class="as">
            · led {{ leadsOf(left) }}</span
          >
        </div>
        <div>
          <TeamIcons
            :team="left.team"
            :highlight="hasHighlight"
            :tera="left.details?.tera"
            :brought="left.details?.brought"
            :dim-unbrought="bringLimited"
            mirror
          />
        </div>
      </div>
      <div class="tt-score sv-result">
        <span
          v-if="mine"
          class="sv-resbadge"
          :class="scouted.result"
          :title="margin ? `Remaining: ${margin}` : undefined"
          >{{ letter }}<small v-if="margin"> {{ margin }}</small></span
        >
        <i v-else>vs</i>
      </div>
      <div class="tt-side r">
        <div class="tt-who sv-who-right">
          <span v-if="leadsOf(right)" class="as sv-lead-right"
            >led {{ leadsOf(right) }}</span
          >
          <span v-if="leadsOf(right)" class="as sv-sep-right" aria-hidden="true"
            >·</span
          >
          <b v-if="right.won" class="win sv-name-right">{{ right.alt }}</b>
          <span v-else class="sv-name-right">{{ right.alt }}</span>
        </div>
        <div>
          <TeamIcons
            :team="right.team"
            :highlight="againstHighlight"
            :tera="right.details?.tera"
            :brought="right.details?.brought"
            :dim-unbrought="bringLimited"
          />
        </div>
      </div>
      <div class="tt-mmeta">
        <span>{{ dateOf(game.time) }}</span>
        <span
          v-if="showFormat"
          class="tt-pill"
          :title="formatName(game.format)"
          >{{ shortFormat(game.format) }}</span
        >
        <span v-if="smogTours" class="tt-pill official">SmogTours</span>
        <span v-if="game.rating > 0" class="tt-pill ladder"
          >rated {{ game.rating }}</span
        >
        <template v-if="details">
          <span>{{ details.turns }} turns</span>
          <span v-if="details.end !== 'faint' && details.end !== 'forfeit'">{{
            endLabels[details.end]
          }}</span>
          <span
            v-if="!details.teamPreview"
            class="tt-pill"
            title="No Team Preview: the lead is part of the Team"
            >no Team Preview</span
          >
        </template>
        <span v-for="tera in teras" :key="tera.who" class="tt-tera">
          <IconRenderer class="tt-pi tt-mini" :name="tera.pokemon" />Tera
          {{ tera.type }} T{{ tera.turn }}
          <span class="tt-muted">({{ tera.who }})</span>
        </span>
        <span class="tt-mmeta-actions" @click.stop>
          <template v-if="linkable">
            <a :href="replayUrl(game.id)" target="_blank" rel="noopener"
              >Replay ↗&#xFE0E;</a
            >
            <a
              :href="getAnalyzeLink(replayUrl(game.id))"
              target="_blank"
              rel="noopener"
              >Analyze ↗&#xFE0E;</a
            >
          </template>
          <span v-else class="tt-muted">local file</span>
          <span class="tt-chev" aria-hidden="true">{{ open ? "▴" : "▾" }}</span>
        </span>
      </div>
    </div>
    <div v-if="open" class="tt-games">
      <div class="tt-game">
        <div class="tt-gsides">
          <div>
            <div
              class="tt-line"
              style="justify-content: space-between; margin-bottom: 4px"
            >
              <div class="tt-label">{{ left.alt }}</div>
              <button
                v-if="left.team"
                type="button"
                class="tt-btn tt-small"
                title="Copy this side's Team as Showdown text"
                @click="copySide('left', left)"
              >
                {{ copied === "left" ? "Copied ✓" : "Copy team" }}
              </button>
            </div>
            <TeamSets
              :team="left.team"
              :highlight="hasHighlight"
              :format="game.format"
            />
          </div>
          <div>
            <div
              class="tt-line"
              style="justify-content: space-between; margin-bottom: 4px"
            >
              <div class="tt-label">{{ right.alt }}</div>
              <button
                v-if="right.team"
                type="button"
                class="tt-btn tt-small"
                title="Copy this side's Team as Showdown text"
                @click="copySide('right', right)"
              >
                {{ copied === "right" ? "Copied ✓" : "Copy team" }}
              </button>
            </div>
            <TeamSets
              :team="right.team"
              :highlight="againstHighlight"
              :format="game.format"
            />
          </div>
        </div>
        <GameDetails :game="game" :left="left" />
        <div class="tt-line tt-small" style="margin-top: 8px">
          <template v-if="linkable">
            <a :href="replayUrl(game.id)" target="_blank" rel="noopener"
              >Replay ↗&#xFE0E;</a
            >
            <a
              :href="getAnalyzeLink(replayUrl(game.id))"
              target="_blank"
              rel="noopener"
              >Analyze ↗&#xFE0E;</a
            >
          </template>
          <span v-else class="tt-muted">local file ·</span>
          <span class="tt-muted">{{ displayId }}</span>
        </div>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { isSmogTours, remainingOf, type ScoutedGame } from "@/scout/games";
import { isLocalReplay, localReplayPrefix } from "@/scout/search";
import { toApiTeam } from "@/tournament/export";
import { endLabels, replayUrl, type GameSide } from "@/tournament/model";
import type { Highlight } from "@/tournament/useTournamentView";
import { getAnalyzeLink } from "@/util/dashboardHelper";
import { teamToText } from "@/util/textHelper";

const properties = withDefaults(
  defineProps<{
    scouted: ScoutedGame;
    formatName: (id: string) => string;
    shortFormat: (id: string) => string;
    showFormat?: boolean;
    hasHighlight?: Highlight;
    againstHighlight?: Highlight;
  }>(),
  {
    showFormat: true,
    hasHighlight: undefined,
    againstHighlight: undefined,
  },
);

const open = ref(false);

const game = computed(() => properties.scouted.game);
const details = computed(() => game.value.details ?? null);
/** The side the search is about; a search without names has both, shown as the replay has them. */
const mine = computed(() => properties.scouted.searched !== null);
const left = computed(() => properties.scouted.mine);
const right = computed(() => properties.scouted.mine.opponent);
const smogTours = computed(() => isSmogTours(game.value.id));
const linkable = computed(() => !isLocalReplay(game.value.id));
const displayId = computed(() =>
  isLocalReplay(game.value.id)
    ? game.value.id.slice(localReplayPrefix.length)
    : game.value.id,
);

/** Bring-6-Pick-4 / Bring-6-Pick-3 formats where unbrought bench Pokémon should be visually dimmed. */
const bringLimited = computed(() =>
  /(vgc|bss|battlestadium|1v1|2v2|3v3)/.test(game.value.format),
);

const letter = computed(() => {
  if (properties.scouted.result === "won") {
    return "W";
  }
  return properties.scouted.result === "lost" ? "L" : "–";
});

/** Remaining Pokémon margin (e.g. "3–0") when the game ended with all fainted. */
const margin = computed(() => {
  if (details.value?.end !== "faint") {
    return "";
  }
  const leftLeft = remainingOf(left.value);
  const rightLeft = remainingOf(right.value);
  return leftLeft !== null && rightLeft !== null
    ? `${leftLeft}–${rightLeft}`
    : "";
});

const leadsOf = (side: GameSide) => side.details?.leads.join(" + ") ?? "";
const teras = computed(() =>
  [left.value, right.value].flatMap((side) =>
    side.details?.tera ? [{ who: side.alt, ...side.details.tera }] : [],
  ),
);

const dateOf = (time: number) =>
  new Date(time * 1000).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const copied = ref<"left" | "right" | null>(null);
let copyTimer: ReturnType<typeof setTimeout> | undefined;
onBeforeUnmount(() => clearTimeout(copyTimer));

const copySide = (which: "left" | "right", side: GameSide) => {
  if (!side.team) {
    return;
  }
  const paste = teamToText(
    toApiTeam({ team: side.team, sides: [side] }, properties.formatName),
  );
  navigator.clipboard?.writeText(paste).catch(() => {});
  copied.value = which;
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    if (copied.value === which) {
      copied.value = null;
    }
  }, 1600);
};
</script>
