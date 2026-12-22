<template>
  <b-form-textarea
    v-if="text !== ''"
    :model-value="text"
    class="statisticsText mb-3"
    :rows="rows"
    :readonly="true"
  />
</template>

<script setup lang="ts">
const properties = defineProps<{
  text: string;
}>();

/** As high as the text, up to this many lines; a longer text scrolls. */
const maximumRows = 53;
const rows = computed(() =>
  Math.min(properties.text.trimEnd().split("\n").length, maximumRows),
);
</script>

<style scoped>
.statisticsText {
  font-family:
    Consolas, Menlo, Monaco, "Lucida Console", "Courier New", Courier, monospace;
  font-size: 11px;
}
</style>
