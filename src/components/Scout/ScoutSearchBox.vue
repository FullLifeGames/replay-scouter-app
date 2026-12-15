<template>
  <div class="tt-stack" style="gap: 6px">
    <div class="sv-search" :class="{ big }">
      <div class="tt-chips sv-chipbox" @click="input?.focus()">
        <span
          v-for="name in draft.names"
          :key="`n:${name}`"
          class="tt-chip text on"
        >
          <span class="kind">Player</span> {{ name }}
          <button
            type="button"
            :aria-label="`Remove ${name}`"
            @click.stop="remove('names', name)"
          >
            ×
          </button>
        </span>
        <span
          v-for="format in draft.formats"
          :key="`f:${format}`"
          class="tt-chip text on"
        >
          <span class="kind">Format</span> {{ scout.shortFormat(format) }}
          <button
            type="button"
            :aria-label="`Remove ${scout.formatName(format)}`"
            @click.stop="remove('formats', format)"
          >
            ×
          </button>
        </span>
        <span
          v-for="replay in draft.replays"
          :key="`r:${replay}`"
          class="tt-chip text on"
        >
          <span class="kind">Replay</span> {{ replay }}
          <button
            type="button"
            :aria-label="`Remove ${replay}`"
            @click.stop="remove('replays', replay)"
          >
            ×
          </button>
        </span>
        <div class="tt-suggest sv-grow">
          <input
            :id="id"
            ref="input"
            v-model="text"
            class="sv-input"
            :placeholder="placeholder"
            autocomplete="off"
            aria-label="Showdown names, Formats or replay links"
            @keydown.enter.prevent="enter"
            @keydown.down.prevent="move(1)"
            @keydown.up.prevent="move(-1)"
            @keydown.backspace="back"
            @keydown.esc="text = ''"
            @paste="paste"
          />
          <div v-if="suggestions.length > 0" class="tt-sugg" role="listbox">
            <button
              v-for="(suggestion, index) in suggestions"
              :key="`${suggestion.kind}:${suggestion.value}`"
              type="button"
              role="option"
              :class="{ act: index === active }"
              :aria-selected="index === active"
              @mousedown.prevent="pick(suggestion)"
            >
              <span class="tt-label" style="min-width: 52px">{{
                suggestion.kind
              }}</span>
              <span>{{ suggestion.label }}</span>
              <span v-if="suggestion.detail" class="cnt">{{
                suggestion.detail
              }}</span>
            </button>
          </div>
        </div>
      </div>
      <button
        v-if="!scout.loading.value"
        type="button"
        class="tt-btn primary sv-scout"
        :disabled="!ready"
        @click="go"
      >
        Scout
      </button>
      <button
        v-else
        type="button"
        class="tt-btn sv-scout"
        @click="scout.stop()"
      >
        Stop
      </button>
    </div>
    <div v-if="!big" class="sv-dates tt-small">
      <span class="tt-muted">Played between</span>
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
      <span v-if="changed" class="tt-muted"
        >The search changed: Scout reads those replays.</span
      >
    </div>
    <ScoutProgress v-if="!big" :scout="scout" />
  </div>
</template>

<script setup lang="ts">
import formats from "virtual:formats";
import { canSearch, sameSearch, type Search } from "@/scout/search";
import { replayIdsIn } from "@/scout/showdown";
import type { ScoutView } from "@/scout/useScout";
import { formatSearchIds, toId } from "@/tournament/model";

const properties = withDefaults(
  defineProps<{
    scout: ScoutView;
    id?: string;
    big?: boolean;
    placeholder?: string;
  }>(),
  {
    id: "sv-search",
    big: false,
    placeholder: "Showdown names, a Format like gen9ou, or paste replay links",
  },
);

const input = ref<HTMLInputElement>();
const text = ref("");
const active = ref(0);
const draft = properties.scout.draft;

const ready = computed(
  () => canSearch(draft.value) || text.value.trim() !== "",
);
const changed = computed(() => {
  const searched = properties.scout.state.value.search;
  return searched !== null && !sameSearch(searched, draft.value);
});

type ListKey = "names" | "formats" | "replays";

const add = (key: ListKey, value: string) => {
  if (!draft.value[key].includes(value)) {
    draft.value = { ...draft.value, [key]: [...draft.value[key], value] };
  }
  text.value = "";
};
const remove = (key: ListKey, value: string) => {
  draft.value = {
    ...draft.value,
    [key]: draft.value[key].filter((other) => other !== value),
  };
};

interface Pick {
  kind: "Player" | "Format";
  value: string;
  label: string;
  detail?: string;
}

const generationOf = (id: string) => Number(/^gen(\d+)/.exec(id)?.[1] ?? 0);

const matchRank = (id: string, name: string, wanted: string) => {
  const keys = formatSearchIds(id, name);
  if (keys.includes(wanted)) {
    return 3;
  }
  if (keys.some((key) => key.startsWith(wanted))) {
    return 2;
  }
  return keys.some((key) => key.includes(wanted)) ? 1 : 0;
};

const suggestions = computed<Pick[]>(() => {
  const typed = text.value.trim();
  const wanted = toId(typed);
  if (wanted === "") {
    return [];
  }
  const scored = formats
    .filter((format) => !draft.value.formats.includes(format.id))
    .map((format) => ({
      format,
      rank: matchRank(format.id, format.name, wanted),
    }))
    .filter((entry) => entry.rank > 0)
    .sort(
      (a, b) =>
        b.rank - a.rank ||
        generationOf(b.format.id) - generationOf(a.format.id) ||
        a.format.id.length - b.format.id.length,
    );
  const found = scored.slice(0, 6).map(
    ({ format }): Pick => ({
      kind: "Format",
      value: format.id,
      label: format.name,
      detail: format.id,
    }),
  );
  // a Format's id or short name typed in full ("gen5ou", "BW OU") is meant as the Format
  const exact = scored[0]?.rank === 3;
  const player: Pick = {
    kind: "Player",
    value: typed,
    label: typed,
    detail: "Showdown name",
  };
  return exact ? [...found, player] : [player, ...found];
});
watch(suggestions, () => {
  active.value = 0;
});

const pick = (suggestion: Pick) =>
  add(suggestion.kind === "Player" ? "names" : "formats", suggestion.value);

const move = (step: number) => {
  const count = suggestions.value.length;
  if (count > 0) {
    active.value = (active.value + step + count) % count;
  }
};

const go = () => {
  if (text.value.trim() !== "") {
    enter();
  }
  properties.scout.scout();
};

const enter = () => {
  const ids = replayIdsIn(text.value);
  if (ids.length > 0) {
    for (const id of ids) {
      add("replays", id);
    }
    return;
  }
  const chosen = suggestions.value[active.value];
  if (chosen) {
    pick(chosen);
  } else if (canSearch(draft.value)) {
    properties.scout.scout();
  }
};

const back = () => {
  if (text.value !== "") {
    return;
  }
  const last = (["replays", "formats", "names"] as ListKey[]).find(
    (key) => draft.value[key].length > 0,
  );
  if (last) {
    draft.value = { ...draft.value, [last]: draft.value[last].slice(0, -1) };
  }
};

const paste = (event: ClipboardEvent) => {
  const ids = replayIdsIn(event.clipboardData?.getData("text") ?? "");
  if (ids.length > 0) {
    event.preventDefault();
    const next: Search = { ...draft.value };
    next.replays = [...new Set([...next.replays, ...ids])];
    draft.value = next;
  }
};
</script>
