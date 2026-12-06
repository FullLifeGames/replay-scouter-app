<template>
  <article class="tt-match" :class="{ open }">
    <div
      class="tt-mrow"
      role="button"
      tabindex="0"
      :aria-expanded="open"
      @click="open = !open"
      @keydown.enter="open = !open"
    >
      <div class="tt-side">
        <div class="tt-who">
          <b :class="{ win: left.won }">{{ left.alt }}</b>
          <span v-if="leadsOf(left)" class="as">
            · led {{ leadsOf(left) }}</span
          >
        </div>
        <div>
          <TeamIcons :team="left.team" :highlight="has" mirror />
        </div>
      </div>
      <div class="tt-score sv-result">
        <span v-if="mine" :class="scouted.result === 'won' ? 'w' : 'l'">{{
          letter
        }}</span>
        <i v-else>vs</i>
      </div>
      <div class="tt-side r">
        <div class="tt-who">
          <span v-if="leadsOf(right)" class="as"
            >led {{ leadsOf(right) }} ·
          </span>
          <span :class="{ 'sv-win': right.won }">{{ right.alt }}</span>
        </div>
        <div><TeamIcons :team="right.team" :highlight="against" /></div>
      </div>
      <div class="tt-mmeta">
        <span>{{ dateOf(game.time) }}</span>
        <span
          v-if="showFormat"
          class="tt-pill"
          :title="formatName(game.format)"
          >{{ shortFormat(game.format) }}</span
        >
        <template v-if="details">
          <span>{{ details.turns }} turns</span>
          <span :class="{ 'tt-flag': details.end !== 'faint' }">{{
            endLabels[details.end]
          }}</span>
          <span
            v-if="!details.teamPreview"
            class="tt-pill"
            title="No Team Preview: the lead is part of the Team"
            >no Team Preview</span
          >
        </template>
        <span v-if="game.rating > 0">rated {{ game.rating }}</span>
        <span v-for="tera in teras" :key="tera.who" class="tt-tera">
          <IconRenderer class="tt-pi tt-mini" :name="tera.pokemon" />{{
            tera.type
          }}
          T{{ tera.turn }}
          <span class="tt-muted">({{ tera.who }})</span>
        </span>
        <a :href="replayUrl(game.id)" target="_blank" rel="noopener" @click.stop
          >Replay ↗</a
        >
      </div>
    </div>
    <div v-if="open" class="tt-games">
      <div class="tt-game">
        <div class="tt-gsides">
          <div>
            <div class="tt-label">{{ left.alt }}</div>
            <TeamSets
              :team="left.team"
              :highlight="has"
              :format="game.format"
              mirror
            />
          </div>
          <div>
            <div class="tt-label">{{ right.alt }}</div>
            <TeamSets
              :team="right.team"
              :highlight="against"
              :format="game.format"
            />
          </div>
        </div>
        <GameDetails :game="game" :left="left" />
        <div class="tt-line tt-small" style="margin-top: 8px">
          <a :href="replayUrl(game.id)" target="_blank" rel="noopener"
            >Replay ↗</a
          >
          <a
            :href="getAnalyzeLink(replayUrl(game.id))"
            target="_blank"
            rel="noopener"
            >Analyze ↗</a
          >
          <span class="tt-muted">{{ game.id }}</span>
        </div>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { ScoutedGame } from "@/scout/games";
import { endLabels, replayUrl, type GameSide } from "@/tournament/model";
import type { Highlight } from "@/tournament/useTournamentView";
import { getAnalyzeLink } from "@/util/dashboardHelper";

const properties = withDefaults(
  defineProps<{
    scouted: ScoutedGame;
    formatName: (id: string) => string;
    shortFormat: (id: string) => string;
    showFormat?: boolean;
    highlight?: Highlight;
  }>(),
  { showFormat: true, highlight: undefined },
);

const open = ref(false);

const game = computed(() => properties.scouted.game);
const details = computed(() => game.value.details ?? null);
/** The side the search is about; a search without names has both, shown as the replay has them. */
const mine = computed(() => properties.scouted.searched !== null);
const left = computed(() => properties.scouted.mine);
const right = computed(() => properties.scouted.mine.opponent);
const letter = computed(() => {
  if (properties.scouted.result === "won") {
    return "W";
  }
  return properties.scouted.result === "lost" ? "L" : "–";
});

/** The marks of one side: what "Team has" asks for on the left, "Against a Team with" on the right. */
const marks = (kind: "has" | "against") =>
  computed<Highlight | undefined>(() =>
    properties.highlight
      ? new Map([...properties.highlight].filter(([, mark]) => mark === kind))
      : undefined,
  );
const has = marks("has");
const against = marks("against");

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
</script>
