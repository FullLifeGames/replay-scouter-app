<template>
  <b-form-group
    class="mb-3"
    label-class="fw-bold pt-0"
    label="Sort Options"
    label-for="sort-input"
    description="Select your sorting options for the content down below"
  >
    <b-form-tags v-model="values" size="lg" no-outer-focus>
      <template #default="{ disabled }">
        <ul v-if="values.length > 0" class="list-inline d-inline-block mb-2">
          <li v-for="tag in values" :key="tag" class="list-inline-item">
            <b-form-tag
              :title="tag"
              :disabled="disabled"
              @remove="removeTag(tag)"
              >{{ tag }}</b-form-tag
            >
          </li>
        </ul>
        <b-form-select
          id="sort-input"
          :model-value="chosen"
          :disabled="disabled || availableOptions.length === 0"
          :options="availableOptions"
          @update:model-value="inputOption"
        >
          <template #first>
            <!-- This is required to prevent bugs with Safari -->
            <option disabled :value="null">Choose a tag...</option>
          </template>
        </b-form-select>
      </template>
    </b-form-tags>
  </b-form-group>
</template>

<script setup lang="ts">
import type { SortOptions } from "@/types/sortOptions";

const emit = defineEmits<{
  (event: "change", values: SortOptions[]): void;
}>();

// From: https://bootstrap-vue-next.github.io/bootstrap-vue-next/docs/components/form-tags.html
const options = ref<SortOptions[]>([
  "Date (Asc)",
  "Date (Desc)",
  "Format (Asc)",
  "Format (Desc)",
  "Number of Replays (Asc)",
  "Number of Replays (Desc)",
  "Player (Asc)",
  "Player (Desc)",
  "Rating (Asc)",
  "Rating (Desc)",
  "Views (Asc)",
  "Views (Desc)",
]);
const values = ref<SortOptions[]>([]);

const availableOptions = computed(() =>
  options.value.filter((opt) => !values.value.includes(opt)),
);

watch(values, () => emit("change", [...values.value]), { deep: true });

// The box only adds: the option goes to the tags above it, and the box asks for the next one. It has to
// take the option first, or the browser shows the one that moved into its place as if it were chosen.
const chosen = ref<SortOptions | null>(null);
const inputOption = async (option: SortOptions | SortOptions[] | null) => {
  if (option === null || Array.isArray(option)) {
    return;
  }
  chosen.value = option;
  values.value.push(option);
  await nextTick();
  chosen.value = null;
};
const removeTag = (option: SortOptions) => {
  values.value.splice(values.value.indexOf(option), 1);
};

defineExpose({ values });
</script>

<style scoped></style>
