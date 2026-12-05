import {
  createRouter,
  createWebHashHistory,
  type RouteRecordRaw,
} from "vue-router";
import HomePage from "@/views/HomePage.vue";
import TournamentsPage from "@/views/TournamentsPage.vue";
import SmogonDump from "@/views/SmogonDump.vue";
import type { EventType, Emitter } from "mitt";

export const routes: RouteRecordRaw[] = [
  {
    path: "/",
    name: "HomePage",
    // NOTE: you can also apply meta information
    // meta: {authRequired: false }
    component: HomePage,
    // NOTE: you can also lazy-load the component
    // component: () => import("@/views/About.vue")
  },
  {
    path: "/scouter",
    name: "HomePage",
    // NOTE: you can also apply meta information
    // meta: {authRequired: false }
    component: HomePage,
    // NOTE: you can also lazy-load the component
    // component: () => import("@/views/About.vue")
  },
  {
    path: "/tournaments",
    name: "TournamentsPage",
    // NOTE: you can also apply meta information
    // meta: {authRequired: false }
    component: TournamentsPage,
    // NOTE: you can also lazy-load the component
    // component: () => import("@/views/About.vue")
  },
  {
    // The new Tournament Teams page, the navbar's entry; it links to the Classic view at /tournaments.
    path: "/tournamentTeams",
    name: "TournamentTeams",
    component: () => import("@/views/TournamentTeamsPage.vue"),
  },
  {
    // PROTOTYPE (branch prototype/scouter-v2-mockups only): the Replay Scouter v2 mockups.
    path: "/scouterMockups",
    name: "ScouterMockups",
    component: () => import("@/prototype/scouterV2/ScouterMockupsPage.vue"),
  },
  {
    path: "/smogonDump",
    name: "SmogonDump",
    // NOTE: you can also apply meta information
    // meta: {authRequired: false }
    component: SmogonDump,
    // NOTE: you can also lazy-load the component
    // component: () => import("@/views/About.vue")
  },
  {
    path: "/:pathMatch(.*)*",
    name: "HomePage",
    // NOTE: you can also apply meta information
    // meta: {authRequired: false }
    component: HomePage,
    // NOTE: you can also lazy-load the component
    // component: () => import("@/views/About.vue")
  },
];

const createCustomRouter = (emitter: Emitter<Record<EventType, unknown>>) => {
  const router = createRouter({
    history: createWebHashHistory(),
    routes,
  });

  router.beforeEach((to, from, next) => {
    if (typeof to.matched[0]?.components?.default === "function") {
      emitter.emit("asyncComponentLoading", to); // Start progress bar
    }
    next();
  });

  router.beforeResolve((to, from, next) => {
    next();
    emitter.emit("asyncComponentLoaded"); // Stop progress bar
  });

  return router;
};

export default createCustomRouter;
