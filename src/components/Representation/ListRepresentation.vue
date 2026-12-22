<template>
  <div>
    <b-card no-body class="mb-2">
      <b-card-header>
        <h4>{{ scoutingResult.outputs?.header || "Scouting Result" }}</h4>
      </b-card-header>

      <b-card-body>
        <b-list-group>
          <b-list-group-item v-for="(team, index) in teams" :key="index">
            <h5>Team {{ index + 1 }} ({{ getFormat(team) }})</h5>

            <b-table
              :items="team.pokemon"
              :fields="pokemonFields"
              :striped="true"
              class="pokemon-table"
            >
              <template #cell(name)="data">
                {{ data.item.name }}
                <span v-if="data.item.lead"
                  >({{ leadLabel(team, data.index) }})</span
                >
                <span v-if="data.item.teraType"
                  >({{ data.item.teraType }})</span
                >
              </template>
              <template #cell(ability)="data">
                {{ data.item.ability }}
              </template>
              <template #cell(item)="data">
                {{ data.item.item }}
              </template>
              <template #cell(moves)="data">
                {{ data.item.moves?.join(", ") }}
              </template>
            </b-table>

            <b-button
              v-b-toggle="`replays-collapse-${index}`"
              variant="secondary"
              class="mt-2"
            >
              View Replays
            </b-button>
            <b-collapse :id="`replays-collapse-${index}`" class="mt-2">
              <b-list-group>
                <b-list-group-item
                  v-for="(replay, replayIndex) in team.replays"
                  :key="replayIndex"
                >
                  <p>Replay ID: {{ replay.id }}</p>
                  <p>
                    Players:
                    {{ replay.players ? replay.players[0] : replay.p1 }} vs.
                    {{ replay.players ? replay.players[1] : replay.p2 }}
                  </p>
                  <p>Winner: {{ replay.winner }}</p>
                  <p>
                    <b-link :href="replay.link" target="_blank" rel="noopener">
                      View Replay Link
                    </b-link>
                    <b-link
                      v-if="replay.link"
                      :href="getAnalyzeLink(replay.link)"
                      target="_blank"
                      rel="noopener"
                      class="ms-3"
                    >
                      Analyze <i-bi-box-arrow-up-right />
                    </b-link>
                  </p>
                </b-list-group-item>
              </b-list-group>
            </b-collapse>
          </b-list-group-item>
        </b-list-group>
      </b-card-body>
    </b-card>
  </div>
</template>

<script lang="ts">
// Inspired by GPT 4
import type { ApiScoutingResult, Team } from "@/api";
import { getAnalyzeLink } from "@/util/dashboardHelper";
import { leadLabel } from "@/util/leadHelper";
import { getFormatFromTeam } from "@/util/teamCompareFunction";

export default {
  props: {
    scoutingResult: {
      type: Object as PropType<ApiScoutingResult>,
      required: true,
    },
    teams: {
      type: Array as PropType<Team[]>,
      required: true,
    },
  },
  data() {
    return {
      pokemonFields: ["name", "ability", "item", "moves"],
    };
  },
  methods: {
    getFormat(team: Team) {
      return getFormatFromTeam(team);
    },
    leadLabel(team: Team, index: number) {
      return leadLabel(team, index);
    },
    getAnalyzeLink(replayLink: string) {
      return getAnalyzeLink(replayLink);
    },
  },
};
</script>

<style scoped>
.pokemon-table {
  margin-bottom: 0;
}
</style>
