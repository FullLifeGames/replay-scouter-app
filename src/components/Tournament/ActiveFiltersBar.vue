<template>
  <div
    v-if="chips.length > 0"
    class="tt-activebar"
    role="region"
    aria-label="Active filters"
  >
    <span class="tt-label">Active:</span>
    <div class="tt-chips">
      <span
        v-for="chip in chips"
        :key="chip.id"
        class="tt-chip text"
        :class="chip.exclude ? 'neg' : 'on'"
      >
        <span v-if="chip.kind" class="kind">{{ chip.kind }}</span>
        <span>{{ chip.label }}</span>
        <button
          type="button"
          :aria-label="`Remove ${chip.label}`"
          @click="chip.remove()"
        >
          ×
        </button>
      </span>
    </div>
    <button
      type="button"
      class="tt-btn link tt-small"
      style="margin-left: auto"
      @click="emit('clear')"
    >
      Clear all
    </button>
  </div>
</template>

<script setup lang="ts">
export interface FilterChip {
  id: string;
  label: string;
  kind?: string;
  exclude?: boolean;
  remove: () => void;
}

defineProps<{ chips: FilterChip[] }>();
const emit = defineEmits<{ clear: [] }>();
</script>
