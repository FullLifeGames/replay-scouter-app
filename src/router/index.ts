import {
  createRouter,
  createWebHashHistory,
  type RouteRecordRaw,
} from "vue-router";
import type { EventType, Emitter } from "mitt";
import { readViewChoice } from "@/scout/search";

// Every page is loaded when it is opened, so a visitor of the new pages doesn't download the Classic ones.
export const routes: RouteRecordRaw[] = [
  {
    path: "/",
    name: "HomePage",
    component: () => import("@/views/HomePage.vue"),
  },
  {
    path: "/scouter",
    name: "ScouterClassic",
    component: () => import("@/views/HomePage.vue"),
  },
  {
    path: "/tournaments",
    name: "TournamentsPage",
    component: () => import("@/views/TournamentsPage.vue"),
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
    component: () => import("@/views/SmogonDump.vue"),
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

const reloadKey = "scouter.reloadedAt";

/**
 * A deployment replaces the pages' files, so a tab that was open before it can't load another page any more.
 * Loads the new version at the page that was asked for; at most once a minute, in case that doesn't help.
 */
const reloadAt = (fullPath: string) => {
  if (Date.now() - Number(sessionStorage.getItem(reloadKey)) < 60_000) {
    return;
  }
  sessionStorage.setItem(reloadKey, String(Date.now()));
  globalThis.location.hash = fullPath;
  globalThis.location.reload();
};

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

  router.onError((_error, to) => {
    emitter.emit("asyncComponentLoaded");
    reloadAt(to.fullPath);
  });

  return router;
};

export default createCustomRouter;
