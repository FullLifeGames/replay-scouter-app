<template>
  <div class="tt-small tt-muted sv-progress" aria-live="polite">
    <template v-if="scout.loading.value">
      <span class="sv-spin" aria-hidden="true" />
      <template v-if="progress && progress.asked > 0">
        Reading replays from Showdown… {{ formatCount(progress.read) }} of
        {{ formatCount(progress.asked) }}
        <template v-if="progress.read > progress.downloaded">
          ({{ formatCount(progress.read - progress.downloaded) }} read
          before)</template
        >
      </template>
      <template v-else>Searching Showdown for replays…</template>
      <template v-if="waiting > 0">
        · Showdown asked to slow down; going on in {{ waiting }} s</template
      >
    </template>
    <template v-else-if="progress && progress.failed > 0">
      {{ formatCount(progress.failed) }}
      {{ progress.failed === 1 ? "replay" : "replays" }} of the last page could
      not be read.
    </template>
  </div>
</template>

<script setup lang="ts">
import type { ScoutView } from "@/scout/useScout";
import { formatCount } from "@/tournament/model";

const properties = defineProps<{ scout: ScoutView }>();

const progress = computed(() => properties.scout.progress.value);

// the seconds left of a pause Showdown asked for
const now = ref(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;
watch(
  () => properties.scout.paused.value,
  (until) => {
    clearInterval(timer);
    now.value = Date.now();
    if (until !== null) {
      timer = setInterval(() => {
        now.value = Date.now();
      }, 1000);
    }
  },
);
onBeforeUnmount(() => clearInterval(timer));
const waiting = computed(() => {
  const until = properties.scout.paused.value;
  return until === null
    ? 0
    : Math.max(0, Math.ceil((until - now.value) / 1000));
});
</script>
