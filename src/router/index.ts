import {
  createRouter,
  createWebHashHistory,
  type RouteRecordRaw,
} from "vue-router";
import HomePage from "@/views/HomePage.vue";
import TournamentsPage from "@/views/TournamentsPage.vue";
import SmogonDump from "@/views/SmogonDump.vue";
import type { EventType, Emitter } from "mitt";
import { readViewChoice } from "@/scout/search";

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
    name: "ScouterClassic",
    component: HomePage,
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
    // The new Replay Scouter, default navbar entry; links to the Classic view at /scouter.
    path: "/replayScouter",
    name: "ReplayScouter",
    component: () => import("@/views/ScouterPage.vue"),
  },
  {
    path: "/smogonDump",
    name: "SmogonDump",
    component: SmogonDump,
  },
  {
    path: "/smogonDumpClassic",
    name: "SmogonDumpClassic",
    component: () => import("@/views/SmogonDumpClassicPage.vue"),
  },
  {
    path: "/:pathMatch(.*)*",
    redirect: "/",
  },
];

const createCustomRouter = (emitter: Emitter<Record<EventType, unknown>>) => {
  const router = createRouter({
    history: createWebHashHistory(),
    routes,
  });

  // The new Scouter is the default for / and /scouter (preserving query params) unless the visitor opted into Classic.
  router.beforeEach((to) => {
    if (
      (to.path === "/" || to.path === "/scouter") &&
      readViewChoice() === "new"
    ) {
      return { path: "/replayScouter", query: to.query };
    }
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
