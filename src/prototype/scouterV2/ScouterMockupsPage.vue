<!-- PROTOTYPE (branch prototype/scouter-v2-mockups, never merged): four layouts for the Replay Scouter v2,
     switched with ?v=A…D and the bar at the bottom. -->
<template>
  <div class="tt sv">
    <component :is="variants[current].component" :key="current" />
    <nav class="sv-switch" aria-label="Mockups">
      <span class="sv-proto">PROTOTYPE</span>
      <button
        v-for="(variant, key) in variants"
        :key="key"
        type="button"
        :class="{ on: key === current }"
        :title="variant.about"
        @click="show(key)"
      >
        <b>{{ key }}</b><span class="sv-name"> {{ variant.name }}</span>
      </button>
      <span class="sv-about">{{ variants[current].about }}</span>
    </nav>
  </div>
</template>

<script setup lang="ts">
import "@/assets/tournament-teams.css";
import "./mockups.css";
import VariantA from "./variants/VariantA.vue";
import VariantB from "./variants/VariantB.vue";
import VariantC from "./variants/VariantC.vue";
import VariantD from "./variants/VariantD.vue";
import VariantE from "./variants/VariantE.vue";

const variants = {
  A: { name: "Tournament Teams + Scout", component: VariantA, about: "The Tournament Teams page as it is: search on top, filters left, tabs Games / Teams / Stats." },
  B: { name: "Search first", component: VariantB, about: "A landing page with recent searches; results full width, filters in one row." },
  C: { name: "Player profile", component: VariantC, about: "What the player plays at a glance, then the lists." },
  D: { name: "Two players", component: VariantD, about: "Two players side by side in a Format both play, with their Games against each other." },
  E: { name: "Combined", component: VariantE, about: "A with the fuller start page, Formats that keep their place, C's profile as a Profile tab, and Teams brought more than once." },
} as const;
type Key = keyof typeof variants;

const route = useRoute();
const router = useRouter();
const current = computed<Key>(() => {
  const wanted = String(route.query.v ?? "E").toUpperCase();
  return wanted in variants ? (wanted as Key) : "E";
});
const show = (key: Key) => router.replace({ query: { v: key } });
</script>
