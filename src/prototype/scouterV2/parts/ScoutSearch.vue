<!-- PROTOTYPE: the search box. Names, Formats and pasted replay links become chips; Scout (or Enter on an
     empty box) asks Showdown. Everything else filters the loaded Games without a new request. -->
<template>
  <div class="tt-stack" style="gap: 6px">
    <div class="sv-search" :class="{ big }">
      <div class="tt-chips sv-chipbox" @click="input?.focus()">
        <span v-for="name in scout.names.value" :key="`n${name}`" class="tt-chip text on">
          <span class="kind">Player</span> {{ name }}
          <button type="button" :aria-label="`Remove ${name}`" @click.stop="remove(scout.names, name)">×</button>
        </span>
        <span v-for="format in scout.formats.value" :key="`f${format}`" class="tt-chip text on">
          <span class="kind">Format</span> {{ shortFormat(format) }}
          <button type="button" :aria-label="`Remove ${format}`" @click.stop="remove(scout.formats, format)">×</button>
        </span>
        <span v-for="link in scout.links.value" :key="link" class="tt-chip text on">
          <span class="kind">Replay</span> {{ link }}
          <button type="button" @click.stop="remove(scout.links, link)">×</button>
        </span>
        <div class="tt-suggest sv-grow">
          <input
            ref="input"
            v-model="text"
            class="sv-input"
            :placeholder="placeholder"
            aria-label="Search"
            @keydown.enter.prevent="enter"
            @keydown.backspace="back"
            @paste="paste"
          />
          <div v-if="suggestions.length > 0" class="tt-sugg">
            <button
              v-for="(suggestion, index) in suggestions"
              :key="suggestion.label"
              type="button"
              :class="{ act: index === 0 }"
              @click="suggestion.pick()"
            >
              <span class="tt-label" style="min-width: 52px">{{ suggestion.kind }}</span>
              {{ suggestion.label }}
              <span class="cnt">{{ suggestion.note }}</span>
            </button>
          </div>
        </div>
      </div>
      <button
        v-if="!scout.loading.value"
        type="button"
        class="tt-btn primary sv-scout"
        :disabled="scout.names.value.length === 0 && scout.formats.value.length === 0 && scout.links.value.length === 0"
        @click="go"
      >
        Scout
      </button>
      <button v-else type="button" class="tt-btn sv-scout" @click="scout.cancel()">Stop</button>
    </div>
    <div v-if="scout.searched.value" class="tt-small tt-muted sv-progress">
      <template v-if="scout.loading.value">
        <span class="sv-spin" aria-hidden="true" /> Reading replays from Showdown… {{ scout.loaded.value }} of
        {{ Math.min(scout.available.value.length, scout.pageSize * Math.ceil((scout.loaded.value + 1) / scout.pageSize)) }}
        (newest first; results show as they come)
      </template>
      <template v-else-if="changed">The search changed: press Scout to read those replays.</template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { toId } from "@/tournament/model";
import { formatNames, scouted, shortFormat } from "../mock";
import type { MockScout } from "../useMockScout";

const properties = withDefaults(
  defineProps<{ scout: MockScout; big?: boolean; placeholder?: string }>(),
  { big: false, placeholder: "A Showdown name, a Format like gen9ou, or paste replay links" },
);
const emit = defineEmits<{ scouted: [] }>();

const input = ref<HTMLInputElement>();
const text = ref("");

const remove = (list: { value: string[] }, value: string) => {
  list.value = list.value.filter((other) => other !== value);
};

const changed = computed(() => {
  const searched = properties.scout.searched.value;
  return (
    !!searched &&
    (searched.names.join() !== properties.scout.names.value.join() ||
      searched.formats.join() !== properties.scout.formats.value.join())
  );
});

const go = () => {
  if (text.value.trim()) {
    enter();
  }
  properties.scout.scout();
  emit("scouted");
};

const addName = (name: string) => {
  if (!properties.scout.names.value.includes(name)) {
    properties.scout.names.value = [...properties.scout.names.value, name];
  }
  text.value = "";
};
const addFormat = (format: string) => {
  if (!properties.scout.formats.value.includes(format)) {
    properties.scout.formats.value = [...properties.scout.formats.value, format];
  }
  text.value = "";
};

const suggestions = computed(() => {
  const wanted = toId(text.value);
  if (!wanted) {
    return [];
  }
  const formats = [...formatNames]
    .filter(([id, name]) => id.includes(wanted) || toId(name).includes(wanted))
    .slice(0, 5)
    .map(([id, name]) => ({ kind: "Format", label: name, note: "", pick: () => addFormat(id) }));
  const known = Object.keys(scouted).filter((name) => name.includes(wanted));
  return [
    { kind: "Player", label: text.value.trim(), note: known.length > 0 ? "saved data" : "", pick: () => addName(text.value.trim()) },
    ...formats,
  ];
});

const enter = () => {
  if (suggestions.value.length > 0) {
    suggestions.value[0].pick();
  } else {
    go();
  }
};
const back = () => {
  if (text.value === "" && properties.scout.formats.value.length > 0) {
    properties.scout.formats.value = properties.scout.formats.value.slice(0, -1);
  } else if (text.value === "" && properties.scout.names.value.length > 0) {
    properties.scout.names.value = properties.scout.names.value.slice(0, -1);
  }
};
const paste = (event: ClipboardEvent) => {
  const pasted = event.clipboardData?.getData("text") ?? "";
  const found = pasted.match(/replay\.pokemonshowdown\.com\/[\w-]+/g);
  if (found) {
    event.preventDefault();
    properties.scout.links.value = [
      ...new Set([...properties.scout.links.value, ...found.map((link) => link.split("/").pop() ?? link)]),
    ];
  }
};
</script>
