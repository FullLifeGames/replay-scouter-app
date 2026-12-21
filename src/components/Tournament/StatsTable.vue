<template>
  <div class="tt-stack" style="gap: 10px">
    <div class="tt-line">
      <div class="tt-seg" role="group" aria-label="Show the statistics as">
        <button type="button" :class="{ on: !asText }" @click="asText = false">
          Table
        </button>
        <button type="button" :class="{ on: asText }" @click="asText = true">
          Text
        </button>
      </div>
      <label v-if="sizes.length > 0" class="tt-line" style="gap: 6px"
        >{{ kind === "combos" ? "Combos of" : "Moves together" }}
        <select v-model.number="size" aria-label="Combo size">
          <option v-for="value in sizes" :key="value" :value="value">
            {{ value }}
          </option>
        </select>
      </label>
      <label v-if="kind === 'combos'" class="tt-line" style="gap: 6px"
        ><input v-model="leads" type="checkbox" /> Leads</label
      >
      <input
        v-model="rowFilter"
        class="tt-text"
        style="flex: 1 1 160px; width: auto"
        :placeholder="rowFilterHint"
        aria-label="Filter the rows"
      />
      <button v-if="asText" type="button" class="tt-btn" @click="copy(text)">
        {{ copied ? "Copied ✓" : "Copy text" }}
      </button>
      <button type="button" class="tt-btn" @click="downloadCsv">
        Download CSV
      </button>
    </div>
    <span class="tt-muted tt-small"
      >{{ formatCount(table.rows.length) }} rows over
      {{ formatCount(table.total) }} Teams of the current search; a Team counts
      once per Game.<template v-if="definition?.details">
        Only Games whose replays were read for their details count.</template
      ><template v-if="unclearShare">
        Left out are {{ unclearShare }} of the Pokémon: more than four of their
        moves are known, but not which of them went together.</template
      ><template v-if="table.rows.length > 0">
        A click on a row shows its {{ unit
        }}<span v-if="anyCanLeaveOut" class="tt-clickhint"
          >, {{ leaveOutHint }}</span
        >.</template
      ></span
    >

    <template v-if="asText">
      <textarea
        readonly
        rows="30"
        aria-label="Statistics as text"
        :value="text"
      />
      <span v-if="table.rows.length > textLimit" class="tt-muted tt-small"
        >The text holds the first {{ formatCount(textLimit) }} rows; the CSV has
        all of them.</span
      >
    </template>
    <template v-else>
      <div class="tt-scroll-x tt-sheet">
        <table class="tt-st">
          <thead>
            <tr>
              <th>#</th>
              <th>{{ label }}</th>
              <th>Usage</th>
              <th class="num">Teams</th>
              <th v-if="!hideWinRate" class="num">Win %</th>
              <th v-if="kind === 'pokemon'" />
            </tr>
          </thead>
          <tbody>
            <template
              v-for="(row, index) in table.rows.slice(0, limit)"
              :key="row.key"
            >
              <tr>
                <td class="tt-muted">{{ index + 1 }}</td>
                <td>
                  <span class="tt-line" style="gap: 6px">
                    <span v-if="iconsOf(row.key).length > 0" class="tt-team">
                      <IconRenderer
                        v-for="name in iconsOf(row.key)"
                        :key="name"
                        :name="name"
                      />
                    </span>
                    <button
                      type="button"
                      class="tt-rowname"
                      :title="
                        canLeaveOut(row.key)
                          ? `Show the ${unit} · ${leaveOutKey}+click: the ${unit} without`
                          : `Show the ${unit}`
                      "
                      @click="pick(row.key, $event)"
                    >
                      {{ row.key }}
                    </button>
                  </span>
                </td>
                <td>
                  <span class="tt-bar"
                    ><i
                      :style="{
                        width: `${share(row.use, table.total) * 100}%`,
                      }"
                  /></span>
                  <span class="tt-small tt-muted">
                    {{ percent(row.use, table.total) }}</span
                  >
                </td>
                <td class="num">{{ formatCount(row.use) }}</td>
                <td v-if="!hideWinRate" class="num">
                  <span class="tt-wr" :class="rating(row)">{{
                    percent(row.wins, row.decided)
                  }}</span>
                </td>
                <td v-if="kind === 'pokemon'">
                  <button
                    type="button"
                    class="tt-btn"
                    :aria-expanded="detailOf === row.key"
                    @click="detailOf = detailOf === row.key ? null : row.key"
                  >
                    {{ detailOf === row.key ? "Less" : "Detail" }}
                  </button>
                </td>
              </tr>
              <tr
                v-if="kind === 'pokemon' && detailOf === row.key"
                class="detail"
              >
                <td />
                <td :colspan="hideWinRate ? 4 : 5">
                  <PokemonFocus
                    :name="row.key"
                    :sides="sides"
                    inline
                    style="padding: 8px 0"
                    @require="
                      (conditions, about, against) =>
                        emit('require', conditions, about, against)
                    "
                  />
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <div v-if="table.rows.length > limit" class="tt-line">
        <button type="button" class="tt-btn" @click="limit += 50">
          Show 50 more
        </button>
        <button type="button" class="tt-btn" @click="limit = table.rows.length">
          Show all {{ formatCount(table.rows.length) }}
        </button>
      </div>
      <div v-if="table.rows.length === 0" class="tt-note">
        Nothing to count in this search.
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { saveAs } from "file-saver";
import { usageCsv, usageText } from "@/tournament/export";
import type { Condition } from "@/tournament/filter";
import { formatCount, type GameSide } from "@/tournament/model";
import {
  comboConditions,
  comboTable,
  pokemonOfRow,
  share,
  tableKinds,
  rowFilterOf,
  tally,
  unclearSets,
  type Row,
  type Table,
} from "@/tournament/statistics";

import { leaveOutHint, leaveOutKey, leavesOut, leftOut } from "@/util/leaveOut";
import { scoutingKey, statsContextKey } from "./scouting";

const properties = defineProps<{
  sides: GameSide[];
  /** The id of one of the table kinds, or "combos". */
  kind: string;
}>();

const emit = defineEmits<{
  /** Asks for the Games/Matches of Teams that meet the Conditions; `about` says what they describe. */
  require: [conditions: Condition[], about: string, against?: Condition[]];
}>();

const scouting = inject(scoutingKey, false);
const statsContext = inject(statsContextKey, null);
const unit = computed(
  () => statsContext?.unit ?? (scouting ? "Games" : "Matches"),
);
const hideWinRate = computed(() => statsContext?.hideWinRate ?? false);

const textLimit = 2000;

const asText = ref(false);
const size = ref(2);
const leads = ref(false);
const rowFilter = ref("");
const limit = ref(30);
const detailOf = ref<string | null>(null);

const definition = computed(() =>
  tableKinds.find((entry) => entry.id === properties.kind),
);
const label = computed(() =>
  properties.kind === "combos"
    ? `Combos of ${size.value}`
    : (definition.value?.label ?? ""),
);

const isMoveCombinations = computed(
  () => properties.kind === "move-combinations",
);
/** How many entries a row of this table can combine; empty for a table without combinations. */
const sizes = computed(() =>
  properties.kind === "combos"
    ? [2, 3, 4, 5, 6]
    : (definition.value?.sizes ?? []),
);
/** The share of the Pokémon that no move combination can count; null when that is none. */
const unclearShare = computed(() => {
  if (!isMoveCombinations.value) {
    return null;
  }
  const { unclear, total } = unclearSets(properties.sides);
  if (unclear === 0) {
    return null;
  }
  return share(unclear, total) < 0.001 ? "under 0.1%" : percent(unclear, total);
});
const rowFilterHint = computed(() => {
  if (isMoveCombinations.value) {
    return "Only rows with this Pokémon or move";
  }
  return definition.value?.byPokemon || properties.kind === "combos"
    ? "Only rows with this Pokémon"
    : "Only rows with…";
});

const counted = computed<Table>(() => {
  if (properties.kind === "combos") {
    return comboTable(properties.sides, size.value, leads.value);
  }
  const kind = definition.value;
  if (!kind) {
    return { total: 0, rows: [] };
  }
  const sides = kind.details
    ? properties.sides.filter((side) => side.details)
    : properties.sides;
  return tally(sides, (team, side) => kind.keysOf(team, side, size.value));
});
const table = computed<Table>(() => {
  if (rowFilter.value.trim() === "") {
    return counted.value;
  }
  const isWanted = rowFilterOf(rowFilter.value);
  return {
    total: counted.value.total,
    rows: counted.value.rows.filter((row) => isWanted(row.key)),
  };
});
watch(
  [() => properties.kind, () => properties.sides, size, leads, rowFilter],
  () => {
    limit.value = 30;
  },
);

const text = computed(() =>
  asText.value ? usageText(table.value, label.value, textLimit) : "",
);

const iconsOf = (key: string) =>
  pokemonOfRow(
    properties.kind === "combos" ? "combos" : (definition.value ?? "combos"),
    key,
  );

const percent = (part: number, whole: number) => {
  const value = share(part, whole) * 100;
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)}%`;
};

const rating = (row: Row) => {
  if (row.decided < 5) {
    return "";
  }
  const won = share(row.wins, row.decided);
  if (won >= 0.55) {
    return "good";
  }
  return won <= 0.45 ? "bad" : "";
};

const conditionsOf = (key: string) => ({
  conditions:
    properties.kind === "combos"
      ? comboConditions(key)
      : (definition.value?.conditions(key) ?? []),
  against:
    properties.kind === "combos"
      ? undefined
      : definition.value?.againstConditions?.(key),
});

const canLeaveOut = (key: string) => {
  const { conditions, against } = conditionsOf(key);
  return leftOut(conditions, against) !== null;
};
const anyCanLeaveOut = computed(() =>
  table.value.rows.some((row) => canLeaveOut(row.key)),
);

const pick = (key: string, event?: MouseEvent) => {
  const { conditions, against } = conditionsOf(key);
  const left = leavesOut(event) ? leftOut(conditions, against) : null;
  if (left) {
    emit("require", left, key);
  } else {
    emit("require", conditions, key, against);
  }
};

const copied = ref(false);
let copyTimer: ReturnType<typeof setTimeout> | undefined;
onBeforeUnmount(() => clearTimeout(copyTimer));

const copy = (value: string) => {
  navigator.clipboard?.writeText(value).catch(() => {});
  copied.value = true;
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    copied.value = false;
  }, 1600);
};

const downloadCsv = () => {
  const file =
    definition.value?.file ??
    (properties.kind === "combos" ? "combos.csv" : "statistics.csv");
  saveAs(
    new Blob([usageCsv(table.value)], { type: "text/csv;charset=utf-8" }),
    sizes.value.length > 0
      ? file.replace(".csv", `_of_${size.value}.csv`)
      : file,
  );
};
</script>
