<template>
  <div v-if="text" class="tt-toast" role="status" aria-live="polite">
    <span>{{ text }}</span>
    <button v-if="canUndo" type="button" @click="emit('undo')">Undo</button>
    <button
      type="button"
      aria-label="Dismiss notification"
      style="text-decoration: none; opacity: 0.75"
      @click="emit('dismiss')"
    >
      ×
    </button>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    text: string | null | undefined;
    canUndo?: boolean;
  }>(),
  { canUndo: true },
);
const emit = defineEmits<{ undo: []; dismiss: [] }>();
</script>
