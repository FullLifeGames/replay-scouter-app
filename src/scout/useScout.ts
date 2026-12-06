/**
 * The Scouter page's state and what it derives: the search, the Games read so far, the filters on them
 * and the URL. A search reads the newest 200 replays first; "Load older" reads the next 200, "Load all"
 * the rest. Everything but the search filters the loaded Games at once.
 */
import formats from "virtual:formats";
import type { LocationQuery } from "vue-router";
import type { Outcome } from "@/tournament/filter";
import { shortenFormatName, toId, type GameSide } from "@/tournament/model";
import { compile, meets } from "@/tournament/query";
import { carriersOf, vocabularyOf } from "@/tournament/statistics";
import type { Highlight } from "@/tournament/useTournamentView";
import {
  scoutedGames,
  teamsOf,
  type ScoutedGame,
  type ScoutTeam,
} from "./games";
import {
  createScouting,
  pageSize,
  type Progress,
  type Scouting,
} from "./scouting";
import {
  canSearch,
  countRefinements,
  emptyRefinements,
  emptySearch,
  parseScoutState,
  readRecent,
  rememberSearch,
  sameSearch,
  toScoutQuery,
  type RecentSearch,
  type Refinements,
  type ScoutState,
  type Search,
} from "./search";
import {
  createDownloader,
  isAbort,
  type Downloader,
  type Fetch,
} from "./showdown";
import { browserStore, type ReplayStore } from "./store";

export interface ScoutOptions {
  downloader?: Downloader;
  store?: ReplayStore;
  fetch?: Fetch;
}

const knownFormats = new Map(formats.map((format) => [format.id, format.name]));

const clone = (search: Search): Search => ({
  names: [...search.names],
  formats: [...search.formats],
  replays: [...search.replays],
  since: search.since,
  until: search.until,
});

const sameQuery = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  JSON.stringify(a) === JSON.stringify(b);

export const useScout = (options: ScoutOptions = {}) => {
  const route = useRoute();
  const router = useRouter();

  const state = ref<ScoutState>(parseScoutState(route.query));
  /** What the search box holds: it becomes the search with Scout. */
  const draft = ref<Search>(
    state.value.search ? clone(state.value.search) : emptySearch(),
  );

  const paused = ref<number | null>(null);
  const downloader =
    options.downloader ??
    createDownloader({
      fetch: options.fetch ?? ((url, init) => globalThis.fetch(url, init)),
      onPause: (until) => {
        paused.value = until;
      },
    });
  const store = options.store ?? browserStore();

  // ------------------------------------------------------------ the URL

  const writeUrl = (push: boolean) => {
    const query = toScoutQuery(state.value);
    if (sameQuery(query, route.query)) {
      return;
    }
    void (push ? router.push({ query }) : router.replace({ query }));
  };

  const update = (patch: Partial<ScoutState>, push = false) => {
    state.value = { ...state.value, ...patch };
    writeUrl(push);
  };

  const refine = (patch: Partial<Refinements>) =>
    update({ refine: { ...state.value.refine, ...patch } });

  const clearRefinements = () => update({ refine: emptyRefinements() });

  // ------------------------------------------------------------ reading

  /** Every side the search is about, of every Game read so far. */
  const loaded = shallowRef<ScoutedGame[]>([]);
  const known = new Set<string>();
  /** Format names of the replays read, for Formats the format list does not know. */
  const seenFormats = new Map<string, string>();
  const loading = ref(false);
  const progress = ref<Progress | null>(null);
  const failure = ref<string | null>(null);
  const more = ref(false);
  /** The Formats of the results in a fixed order: set by the first page, later ones added at the end. */
  const formatOrder = ref<string[]>([]);
  const recent = ref<RecentSearch[]>(readRecent());

  let scouting: Scouting | null = null;
  let running: Search | null = null;
  let controller: AbortController | null = null;

  const formatName = (id: string) =>
    knownFormats.get(id) ?? seenFormats.get(id) ?? id;
  const shortFormat = (id: string) => shortenFormatName(formatName(id));

  const replayCount = computed(
    () => new Set(loaded.value.map((scouted) => scouted.game.id)).size,
  );

  const placeFormats = () => {
    const counts = new Map<string, number>();
    for (const scouted of loaded.value) {
      counts.set(
        scouted.game.format,
        (counts.get(scouted.game.format) ?? 0) + 1,
      );
    }
    const placed = new Set(formatOrder.value);
    formatOrder.value = [
      ...formatOrder.value,
      ...[...counts.entries()]
        .filter(([id]) => !placed.has(id))
        .sort((a, b) => b[1] - a[1])
        .map(([id]) => id),
    ];
  };

  const remember = (search: Search) => {
    const teams = teamsOf(loaded.value);
    recent.value = rememberSearch({
      search,
      at: Date.now(),
      games: replayCount.value,
      team: teams[0]?.team.pokemon.map((mon) => mon.name) ?? [],
    });
  };

  /** Reads the next page of the search, or with `all` every page left. */
  const read = async (all: boolean) => {
    const current = scouting;
    const search = running;
    if (!current || !search || loading.value) {
      return;
    }
    controller = new AbortController();
    const { signal } = controller;
    loading.value = true;
    failure.value = null;
    const pending: ScoutedGame[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = () => {
      timer = undefined;
      if (pending.length > 0 && scouting === current) {
        loaded.value = [...loaded.value, ...pending.splice(0)];
      }
    };
    try {
      do {
        await current.next(
          pageSize,
          (replay, pasted) => {
            if (known.has(replay.id)) {
              return;
            }
            known.add(replay.id);
            seenFormats.set(replay.formatId, replay.formatName);
            pending.push(...scoutedGames(replay, search.names, pasted));
            timer ??= setTimeout(flush, 150);
          },
          (now) => {
            progress.value = now;
          },
          signal,
        );
        clearTimeout(timer);
        flush();
        if (scouting !== current) {
          return;
        }
        placeFormats();
        more.value = current.more();
      } while (all && more.value && !signal.aborted);
      remember(search);
    } catch (error) {
      if (!isAbort(error) && scouting === current) {
        failure.value =
          error instanceof Error ? error.message : "Showdown could not be read";
      }
    } finally {
      clearTimeout(timer);
      flush();
      if (scouting === current) {
        loading.value = false;
        controller = null;
        paused.value = null;
      }
    }
  };

  /** Starts reading a search from its newest replay; null clears the page. */
  const start = (search: Search | null) => {
    controller?.abort();
    controller = null;
    loading.value = false;
    loaded.value = [];
    known.clear();
    formatOrder.value = [];
    progress.value = null;
    failure.value = null;
    more.value = false;
    running = search ? clone(search) : null;
    scouting = search ? createScouting(search, downloader, store) : null;
    if (search) {
      void read(false);
    }
  };

  /** Scout: the search box becomes the search. */
  const scout = () => {
    const search = clone(draft.value);
    if (!canSearch(search)) {
      return;
    }
    const tab =
      state.value.tab === "profile" && search.names.length !== 1
        ? "games"
        : state.value.tab;
    update({ search, tab }, true);
    start(search);
  };

  const openRecent = (entry: RecentSearch) => {
    draft.value = clone(entry.search);
    scout();
  };

  const loadOlder = () => read(false);
  const loadAll = () => read(true);
  const stop = () => controller?.abort();

  /** Back to the empty page with every search option. */
  const reset = () => {
    draft.value = emptySearch();
    update({ search: null, refine: emptyRefinements(), tab: "games" }, true);
    start(null);
  };

  // the browser's back and forward, and links within the page
  watch(
    () => route.query,
    (query: LocationQuery) => {
      const parsed = parseScoutState(query);
      if (sameQuery(toScoutQuery(parsed), toScoutQuery(state.value))) {
        return;
      }
      state.value = parsed;
      if (!sameSearch(parsed.search, running)) {
        draft.value = parsed.search ? clone(parsed.search) : emptySearch();
        start(parsed.search);
      }
    },
  );

  onMounted(() => {
    if (state.value.search) {
      start(state.value.search);
    }
  });
  onBeforeUnmount(() => controller?.abort());

  // ------------------------------------------------------------ the filters, at once

  const shown = computed(() => {
    const filter = state.value.refine;
    const has = compile(filter.has);
    const against = compile(filter.against);
    const opponent = toId(filter.opponent);
    const players = new Set(filter.players.map((name) => toId(name)));
    const formats = new Set(filter.formats);
    return loaded.value.filter(
      (scouted) =>
        (formats.size === 0 || formats.has(scouted.game.format)) &&
        (players.size === 0 ||
          (scouted.searched !== null && players.has(toId(scouted.searched)))) &&
        (opponent === "" ||
          toId(scouted.mine.opponent.alt).includes(opponent)) &&
        meets(scouted.mine.team, has) &&
        meets(scouted.mine.opponent.team, against) &&
        (filter.outcome === "any" || scouted.result === filter.outcome) &&
        (filter.ended === "any" ||
          scouted.game.details?.end === filter.ended) &&
        (filter.rated === "any" ||
          (filter.rated === "rated") === scouted.replay.game.rated),
    );
  });

  const refinements = computed(() => countRefinements(state.value.refine));

  const sortValue = (scouted: ScoutedGame): number | string => {
    switch (state.value.sort) {
      case "format": {
        return formatName(scouted.game.format);
      }
      case "player": {
        return scouted.mine.alt.toLowerCase();
      }
      case "rating": {
        return -scouted.game.rating;
      }
      case "views": {
        return -scouted.game.views;
      }
      default: {
        return -scouted.game.time;
      }
    }
  };

  /** The Games tab: each replay once, seen from the first side it is about. */
  const games = computed(() => {
    const seen = new Set<string>();
    const list = shown.value.filter((scouted) => {
      if (seen.has(scouted.game.id)) {
        return false;
      }
      seen.add(scouted.game.id);
      return true;
    });
    const sign = state.value.reversed ? -1 : 1;
    return list
      .map((scouted) => ({ scouted, key: sortValue(scouted) }))
      .sort((a, b) => {
        if (a.key === b.key) {
          return b.scouted.game.time - a.scouted.game.time;
        }
        return (a.key < b.key ? -1 : 1) * sign;
      })
      .map(({ scouted }) => scouted);
  });

  const allTeams = computed<ScoutTeam[]>(() => teamsOf(shown.value));
  const teams = computed(() =>
    state.value.repeated
      ? allTeams.value.filter((use) => use.games.length > 1)
      : allTeams.value,
  );
  const sides = computed<GameSide[]>(() =>
    shown.value.map((scouted) => scouted.mine),
  );

  const mySides = computed(() => loaded.value.map((scouted) => scouted.mine));
  const theirSides = computed(() =>
    loaded.value.map((scouted) => scouted.mine.opponent),
  );
  const vocabulary = computed(() => vocabularyOf(mySides.value));
  const theirVocabulary = computed(() => vocabularyOf(theirSides.value));
  const carriersOfMine = (pokemon: string[]) =>
    carriersOf(mySides.value, pokemon);
  const carriersOfTheirs = (pokemon: string[]) =>
    carriersOf(theirSides.value, pokemon);

  const highlight = computed<Highlight>(() => {
    const marks: Highlight = new Map();
    for (const condition of state.value.refine.has.flat()) {
      if (!condition.exclude) {
        marks.set(toId(condition.on ?? condition.name), "has");
      }
    }
    for (const condition of state.value.refine.against.flat()) {
      if (!condition.exclude) {
        marks.set(toId(condition.on ?? condition.name), "against");
      }
    }
    return marks;
  });

  /** A statistics row or a profile entry asks for the Games of Teams with these Conditions. */
  const require = (conditions: Refinements["has"][number]) => {
    const groups = state.value.refine.has;
    update({
      tab: "games",
      refine: {
        ...state.value.refine,
        has:
          groups.length === 0
            ? [conditions]
            : groups.map((group) => [...group, ...conditions]),
      },
    });
  };

  const setOutcome = (outcome: Outcome) => refine({ outcome });

  return {
    state,
    draft,
    update,
    refine,
    clearRefinements,
    scout,
    openRecent,
    reset,
    loadOlder,
    loadAll,
    stop,
    loading,
    progress,
    failure,
    paused,
    more,
    loaded,
    replayCount,
    formatOrder,
    recent,
    shown,
    games,
    teams,
    allTeams,
    sides,
    refinements,
    vocabulary,
    theirVocabulary,
    carriersOfMine,
    carriersOfTheirs,
    highlight,
    require,
    setOutcome,
    formatName,
    shortFormat,
    pageSize,
  };
};

export type ScoutView = ReturnType<typeof useScout>;
