<!-- PROTOTYPE: one scouted Game, the searched player on the left, with what the log showed. -->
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
          <b :class="{ win: game.result === 'won' }">{{ game.mine.alt }}</b>
          <span v-if="lead(game.mineRaw)" class="as"> · led {{ lead(game.mineRaw) }}</span>
        </div>
        <div><TeamIcons :team="game.mine.team" :highlight="highlight" mirror /></div>
      </div>
      <div class="tt-score sv-result">
        <span :class="game.result === 'won' ? 'w' : 'l'">{{ resultLetter }}</span>
      </div>
      <div class="tt-side r">
        <div class="tt-who">
          <span v-if="lead(game.theirsRaw)" class="as">led {{ lead(game.theirsRaw) }} · </span>
          <span :class="{ 'sv-win': game.result === 'lost' }">{{ game.theirs.alt }}</span>
        </div>
        <div><TeamIcons :team="game.theirs.team" /></div>
      </div>
      <div class="tt-mmeta">
        <span>{{ dateOf(game.raw.uploadtime) }}</span>
        <span v-if="showFormat" class="tt-pill">{{ shortFormat(game.raw.formatid) }}</span>
        <span>{{ game.raw.turns }} turns</span>
        <span :class="{ 'sv-flag': game.raw.end !== 'faint' }">{{ endLabel[game.raw.end] }}</span>
        <span v-if="game.raw.rating">rated {{ game.raw.rating }}</span>
        <span v-if="!game.raw.preview" class="tt-pill" title="No Team Preview: the lead is part of the Team"
          >no Team Preview</span
        >
        <span v-for="tera in teras" :key="tera.who" class="sv-tera">
          <IconRenderer class="tt-pi sv-mini" :name="tera.species" />{{ tera.type }} T{{ tera.turn }}
          <span class="tt-muted">({{ tera.who }})</span>
        </span>
        <a :href="replayUrl(game.raw.id)" target="_blank" rel="noopener" @click.stop>Replay ↗</a>
      </div>
    </div>
    <div v-if="open" class="tt-games">
      <div class="tt-gsides">
        <div>
          <div class="tt-label">{{ game.mine.alt }}</div>
          <TeamSets :team="game.mine.team" :highlight="highlight" mirror />
        </div>
        <div>
          <div class="tt-label">{{ game.theirs.alt }}</div>
          <TeamSets :team="game.theirs.team" />
        </div>
      </div>
      <div v-if="game.raw.faints.length > 0">
        <div class="tt-label">Fainted, in order</div>
        <div class="sv-faints">
          <span
            v-for="(faint, index) in game.raw.faints"
            :key="index"
            :class="faint.side === mySide ? 'mine' : 'theirs'"
            :title="`${faint.species}, turn ${faint.turn}`"
          >
            <IconRenderer class="tt-pi sv-mini" :name="faint.species" />T{{ faint.turn }}
          </span>
        </div>
      </div>
      <div class="tt-line tt-small">
        <a :href="replayUrl(game.raw.id)" target="_blank" rel="noopener">Replay ↗</a>
        <a :href="getAnalyzeLink(replayUrl(game.raw.id))" target="_blank" rel="noopener">Analyze ↗</a>
        <span class="tt-muted">{{ game.raw.id }}</span>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { replayUrl } from "@/tournament/model";
import type { Highlight } from "@/tournament/useTournamentView";
import { getAnalyzeLink } from "@/util/dashboardHelper";
import { dateOf, endLabel, shortFormat, type RawSide, type ScoutGame } from "../mock";

const properties = withDefaults(
  defineProps<{ game: ScoutGame; showFormat?: boolean; highlight?: Highlight }>(),
  { showFormat: true, highlight: undefined },
);

const open = ref(false);

const resultLetter = computed(() =>
  properties.game.result === "won" ? "W" : properties.game.result === "lost" ? "L" : "T",
);
const mySide = computed(() => (properties.game.raw.sides[0] === properties.game.mineRaw ? "p1" : "p2"));
const lead = (side: RawSide) => side.leads.join(" + ");
const teras = computed(() =>
  [properties.game.mineRaw, properties.game.theirsRaw].flatMap((side) =>
    side.tera ? [{ who: side.name, ...side.tera }] : [],
  ),
);
</script>
