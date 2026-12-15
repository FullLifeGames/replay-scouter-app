/**
 * The Scouter page's state and what it derives: the search, the Games read so far, the filters on them
 * and the URL. A search reads the newest 200 replays first; "Load older" reads the next 200, "Load all"
 * the rest. Everything but the search filters the loaded Games at once.
 */
import formats from "virtual:formats";
import type { LocationQuery } from "vue-router";
import {
  withConditionsInAll,
  type Condition,
  type Outcome,
} from "@/tournament/filter";
import {
  alternatives,
  monthOfTime,
  shortenFormatName,
  toId,
  type GameSide,
  type TokenKind,
} from "@/tournament/model";
import { compile, meets, meetsText, parseText } from "@/tournament/query";
import { carriersOf, type Vocabulary } from "@/tournament/statistics";
import type { Highlight } from "@/tournament/useTournamentView";
import { withOrWithout } from "@/util/leaveOut";
import {
  countUniqueTeams,
  isSmogTours,
  oldestTimeOf,
  scoutedGames,
  summaryOf,
  teamsOf,
  topTeamPokemonOf,
  type ScoutedGame,
  type ScoutTeam,
} from "./games";
import { createReplayParser, type ReplayParser } from "./parser";
import {
  createScouting,
  pageSize,
  readReplay,
  type Progress,
  type Scouting,
} from "./scouting";
import {
  canSearch,
  clearRecentSearches,
  countRefinements,
  deeper,
  effectiveSortFor,
  emptyRefinements,
  emptySearch,
  formatFits,
  isLocalReplay,
  isOfflineLink,
  linkableSearch,
  localReplayPrefix,
  opponentFits,
  parseScoutState,
  readRecent,
  rememberSearch,
  removeRecentSearch,
  sameSearch,
  toScoutQuery,
  type Depth,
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
  type ReplayFile,
} from "./showdown";
import { browserStore, type ReplayStore } from "./store";

export interface ScoutOptions {
  downloader?: Downloader;
  store?: ReplayStore;
  fetch?: Fetch;
  parse?: ReplayParser;
}

export interface ScoutToast {
  text: string;
  undo: ScoutState;
}

const knownFormats = new Map(formats.map((format) => [format.id, format.name]));
const toastSeconds = 8;

const byText = (a: string, b: string) =>
  a.localeCompare(b, "en", { sensitivity: "base" });

const clone = (search: Search): Search => ({
  names: [...search.names],
  formats: [...search.formats],
  replays: [...search.replays],
  since: search.since,
  until: search.until,
});

const cloneState = (value: ScoutState): ScoutState => ({
  ...value,
  search: value.search ? clone(value.search) : null,
  refine: {
    ...value.refine,
    formats: [...value.refine.formats],
    players: [...value.refine.players],
    opponents: [...value.refine.opponents],
    has: value.refine.has.map((group) => group.map((entry) => ({ ...entry }))),
    against: value.refine.against.map((group) =>
      group.map((entry) => ({ ...entry })),
    ),
  },
});

/** Order-insensitive query equality so reordered URL params never trigger spurious router writes. */
const sameQuery = (
  a: Record<string, unknown>,
  b: Record<string, unknown>,
): boolean => {
  const keysA = Object.keys(a).filter((key) => a[key] !== undefined);
  const keysB = Object.keys(b).filter((key) => b[key] !== undefined);
  if (keysA.length !== keysB.length) {
    return false;
  }
  return keysA.every((key) => {
    const left = a[key];
    const right = b[key];
    if (Array.isArray(left) || Array.isArray(right)) {
      return JSON.stringify(left) === JSON.stringify(right);
    }
    return left === right;
  });
};

const emptyVocabulary = (): Vocabulary => ({
  pokemon: new Map(),
  move: new Map(),
  item: new Map(),
  ability: new Map(),
  tera: new Map(),
  lead: new Map(),
});

const addSideToVocabulary = (vocabulary: Vocabulary, side: GameSide) => {
  if (side.team === null) {
    return;
  }
  const increment = (kind: TokenKind, name: string | null) => {
    if (name) {
      vocabulary[kind].set(name, (vocabulary[kind].get(name) ?? 0) + 1);
    }
  };
  for (const mon of side.team.pokemon) {
    increment("pokemon", mon.name);
    for (const item of alternatives(mon.item)) {
      increment("item", item);
    }
    for (const ability of alternatives(mon.ability)) {
      increment("ability", ability);
    }
    for (const tera of alternatives(mon.tera)) {
      increment("tera", tera);
    }
    if (mon.lead) {
      increment("lead", mon.name);
    }
    for (const move of mon.moves) {
      increment("move", move);
    }
  }
};

/**
 * What tells one battle from another, whatever file it came in: its Format, its players and the
 * second it started; the whole log when it has no start time.
 */
export const battleKey = (log: string) => {
  const text = log.replaceAll("\r\n", "\n").trim();
  const start = /^\|t:\|(\d+)$/m.exec(text)?.[1];
  if (start === undefined) {
    // FNV-1a over the log
    let hash = 0x81_1c_9d_c5;
    for (let index = 0; index < text.length; index++) {
      hash = Math.imul(hash ^ (text.codePointAt(index) ?? 0), 0x01_00_01_93);
    }
    return `log:${text.length}:${(hash >>> 0).toString(36)}`;
  }
  const tier = toId(/^\|tier\|(.+)$/m.exec(text)?.[1] ?? "");
  const players = [
    ...new Set(
      [...text.matchAll(/^\|player\|(p\d)\|([^\n|]+)/gm)].map(
        ([, side, name]) => `${side}:${toId(name)}`,
      ),
    ),
  ].sort();
  return `${tier}|${start}|${players.join(",")}`;
};

/** Extracts a Showdown battle log from an uploaded .html, .json or plain .log file. */
export const extractLocalReplay = (
  fileName: string,
  content: string,
): ReplayFile | null => {
  const trimmed = content.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<ReplayFile>;
      if (typeof parsed.log === "string" && parsed.log.length > 0) {
        const rawId = parsed.id || fileName.replace(/\.[^.]+$/, "");
        const id = isLocalReplay(rawId)
          ? rawId
          : `${localReplayPrefix}${rawId || Date.now()}`;
        return {
          id,
          format: parsed.format ?? "",
          formatid: parsed.formatid ?? "",
          players: Array.isArray(parsed.players) ? parsed.players : [],
          log: parsed.log,
          uploadtime: parsed.uploadtime ?? Math.floor(Date.now() / 1000),
          views: parsed.views ?? 0,
          rating: parsed.rating ?? null,
          private: parsed.private ?? 0,
          password: parsed.password ?? null,
        };
      }
    } catch {
      return null;
    }
  }
  const scriptMatch =
    /<script[^>]*class=["']battle-log-data["'][^>]*>([\S\s]*?)<\/script>/i.exec(
      trimmed,
    );
  const log = scriptMatch ? scriptMatch[1].trim() : trimmed;
  if (!log.includes("|player|") && !log.includes("|poke|")) {
    return null;
  }
  const tierMatch = /^\|tier\|(.+)$/m.exec(log);
  const formatName = tierMatch ? tierMatch[1].trim() : "";
  const formatId = toId(formatName);
  const timeMatch = /^\|t:\|(\d+)$/m.exec(log);
  return {
    id: `${localReplayPrefix}${toId(fileName.replace(/\.[^.]+$/, "")) || Date.now()}`,
    format: formatName,
    formatid: formatId,
    players: [],
    log,
    uploadtime: timeMatch
      ? Number.parseInt(timeMatch[1], 10)
      : Math.floor(Date.now() / 1000),
    views: 0,
    rating: null,
    private: 0,
    password: null,
  };
};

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
  const workerParser = options.parse ? null : createReplayParser();
  const parseLog = options.parse ?? workerParser?.parse;

  // ------------------------------------------------------------ undo toast

  const toast = ref<ScoutToast | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  const showToast = (value: ScoutToast | null) => {
    clearTimeout(toastTimer);
    toast.value = value;
    if (value) {
      toastTimer = setTimeout(() => {
        toast.value = null;
      }, toastSeconds * 1000);
    }
  };

  // ------------------------------------------------------------ the URL

  const writeUrl = (push: boolean) => {
    const query = toScoutQuery(state.value);
    if (sameQuery(query, route.query)) {
      return;
    }
    void (push ? router.push({ query }) : router.replace({ query }));
  };

  const update = (
    patch: Partial<ScoutState>,
    push = false,
    undoText?: string,
  ) => {
    const previous = undoText ? cloneState(state.value) : null;
    // a tab is a page of its own for the browser's Back; filters change the current entry
    const newTab = patch.tab !== undefined && patch.tab !== state.value.tab;
    state.value = { ...state.value, ...patch };
    writeUrl(push || newTab);
    if (undoText && previous) {
      showToast({ text: undoText, undo: previous });
    }
  };

  const undo = () => {
    if (!toast.value) {
      return;
    }
    const target = toast.value.undo;
    showToast(null);
    state.value = target;
    writeUrl(false);
  };

  const dismissToast = () => showToast(null);

  const refine = (patch: Partial<Refinements>, undoText?: string) =>
    update({ refine: { ...state.value.refine, ...patch } }, false, undoText);

  const clearRefinements = () =>
    update({ refine: emptyRefinements() }, false, "Cleared filters");

  // ------------------------------------------------------------ reading

  /** Every side the search is about, of every Game read so far. */
  const loaded = shallowRef<ScoutedGame[]>([]);
  const known = new Set<string>();
  /** The battles of the visitor's own files: see `battleKey`. */
  const knownBattles = new Set<string>();
  /** The offline session left last: the browser's Back brings it back while the page is open. */
  let leftOffline: {
    search: Search;
    games: ScoutedGame[];
    ids: string[];
    battles: string[];
  } | null = null;
  const loadedReplayIds = new Set<string>();
  const loadedReplayCount = ref(0);
  /** Incremental vocabularies updated only for newly appended Games (avoids O(N^2) rescans). */
  const vocabulary = shallowRef<Vocabulary>(emptyVocabulary());
  const theirVocabulary = shallowRef<Vocabulary>(emptyVocabulary());
  /** Format names of the replays read, for Formats the format list does not know. */
  const seenFormats = new Map<string, string>();
  const loading = ref(false);
  const progress = ref<Progress | null>(null);
  const failure = ref<string | null>(null);
  const more = ref(false);
  /** The Formats of the results in a fixed order: set by the first page, later ones added at the end. */
  const formatOrder = ref<string[]>([]);
  const recent = ref<RecentSearch[]>(readRecent());
  /** Team key to auto-open when jumping from Profile to Teams. */
  const focusedTeamKey = ref<string | null>(null);
  /** Whether the currently loaded Games came from offline local files. */
  const localMode = ref(false);

  let scouting: Scouting | null = null;
  let running: Search | null = null;
  let controller: AbortController | null = null;
  /** Pages of the running search read so far. */
  let pagesRead = 0;
  /** Stop was pressed: the depth becomes what was read. */
  let stopped = false;

  const formatName = (id: string) =>
    knownFormats.get(id) ?? seenFormats.get(id) ?? id;
  const shortFormat = (id: string) => shortenFormatName(formatName(id));

  const replayCount = computed(() => loadedReplayCount.value);

  const oldestTime = computed(() => oldestTimeOf(loaded.value));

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

  const appendBatch = (entries: ScoutedGame[]) => {
    if (entries.length === 0) {
      return;
    }
    for (const scouted of entries) {
      loadedReplayIds.add(scouted.game.id);
      addSideToVocabulary(vocabulary.value, scouted.mine);
      addSideToVocabulary(theirVocabulary.value, scouted.mine.opponent);
    }
    loadedReplayCount.value = loadedReplayIds.size;
    loaded.value = [...loaded.value, ...entries];
    placeFormats();
    triggerRef(vocabulary);
    triggerRef(theirVocabulary);
  };

  const remember = (search: Search) => {
    const summary = summaryOf(loaded.value);
    recent.value = rememberSearch({
      search,
      at: Date.now(),
      games: summary.games,
      team: topTeamPokemonOf(loaded.value),
      won: summary.won,
      lost: summary.lost,
    });
  };

  /** Adaptive flush cadence: snappy for first 60 games, calmer during large "Load all" runs. */
  const flushDelay = () => (loaded.value.length < 60 ? 100 : 350);

  /** Reads the pages of the search up to `state.depth`, or every page with "all". */
  const read = async () => {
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
        appendBatch(pending.splice(0));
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
            timer ??= setTimeout(flush, flushDelay());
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
        pagesRead += 1;
        placeFormats();
        more.value = current.more();
      } while (
        (state.value.depth === "all" || pagesRead < state.value.depth) &&
        more.value &&
        !signal.aborted
      );
      if (!signal.aborted) {
        remember(search);
      }
    } catch (error) {
      controller?.abort();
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
        if (stopped) {
          update({ depth: Math.max(1, pagesRead) });
        }
      }
      stopped = false;
    }
  };

  /** Starts reading a search from its newest replay; null clears the page. */
  const start = (search: Search | null) => {
    if (
      running?.replays.some((id) => isLocalReplay(id)) &&
      loaded.value.length > 0
    ) {
      leftOffline = {
        search: clone(running),
        games: loaded.value,
        ids: [...known],
        battles: [...knownBattles],
      };
    }
    controller?.abort();
    controller = null;
    loading.value = false;
    localMode.value = false;
    loaded.value = [];
    known.clear();
    knownBattles.clear();
    loadedReplayIds.clear();
    loadedReplayCount.value = 0;
    vocabulary.value = emptyVocabulary();
    theirVocabulary.value = emptyVocabulary();
    formatOrder.value = [];
    progress.value = null;
    failure.value = null;
    more.value = false;
    focusedTeamKey.value = null;
    pagesRead = 0;
    stopped = false;
    running = search ? clone(search) : null;
    scouting = search
      ? createScouting(search, downloader, store, parseLog)
      : null;
    if (search) {
      void read();
    }
  };

  /** Imports local replay files (.html, .log, .json) straight into the Scouter workspace. */
  const importLocalFiles = async (files: FileList | File[]) => {
    const fileArray = [...files];
    if (fileArray.length === 0) {
      return;
    }
    const candidates: ReplayFile[] = [];
    let skipped = 0;
    for (const file of fileArray) {
      const text = await file.text();
      const extracted = extractLocalReplay(file.name, text);
      if (extracted) {
        candidates.push(extracted);
      } else {
        skipped += 1;
      }
    }
    // Prefer the longest log when two dropped files capture the same battle (e.g. mid-game vs finished)
    candidates.sort((a, b) => b.log.length - a.log.length);

    const parsedBatch: ScoutedGame[] = [];
    const ids: string[] = [];
    const names = draft.value.names;
    for (const extracted of candidates) {
      // the same battle in two files counts once; two battles in files of the same name, twice
      const battle = battleKey(extracted.log);
      if (knownBattles.has(battle)) {
        continue;
      }
      let id = extracted.id;
      for (let copy = 2; known.has(id); copy++) {
        id = `${extracted.id}-${copy}`;
      }
      try {
        const game = parseLog ? await parseLog(extracted.log) : undefined;
        const replay = readReplay(extracted, id, game);
        known.add(replay.id);
        knownBattles.add(battle);
        seenFormats.set(replay.formatId, replay.formatName);
        ids.push(replay.id);
        parsedBatch.push(...scoutedGames(replay, names, true));
      } catch {
        skipped += 1;
      }
    }
    if (parsedBatch.length === 0) {
      failure.value =
        "No valid Showdown replay logs found in the dropped files";
      return;
    }
    if (!state.value.search) {
      const search: Search = {
        ...clone(draft.value),
        replays: [...new Set([...draft.value.replays, ...ids])],
      };
      running = clone(search);
      scouting = null;
      localMode.value = true;
      // a page of its own: Back goes to the start page
      update({ search }, true);
    }
    appendBatch(parsedBatch);
    placeFormats();
    failure.value = null;
    if (skipped > 0) {
      showToast({
        text: `Skipped ${skipped} unreadable ${skipped === 1 ? "file" : "files"}`,
        undo: cloneState(state.value),
      });
    }
  };

  /** Scout: the search box becomes the search. */
  const scout = () => {
    const search = clone(draft.value);
    if (!canSearch(search)) {
      return;
    }
    const tab =
      state.value.tab === "profile" && search.names.length === 0
        ? "teams"
        : state.value.tab;
    update({ search, tab, depth: 1 }, true);
    start(search);
  };

  const openRecent = (entry: RecentSearch) => {
    draft.value = clone(entry.search);
    // Clear leftover start-page refinements when opening a saved recent search
    state.value = {
      ...state.value,
      refine: emptyRefinements(),
    };
    scout();
  };

  const removeRecent = (search: Search) => {
    recent.value = removeRecentSearch(search);
  };

  const clearRecent = () => {
    recent.value = clearRecentSearches();
  };

  const clearCache = async () => {
    await store.clear?.();
    showToast({
      text: "Cleared cached replays",
      undo: cloneState(state.value),
    });
  };

  const loadDeeper = (depth: Depth) => {
    if (loading.value) {
      return;
    }
    update({ depth });
    void read();
  };
  const loadOlder = () => loadDeeper(pagesRead + 1);
  const loadAll = () => loadDeeper("all");
  const retry = () => void read();
  const stop = () => {
    if (controller) {
      stopped = true;
      controller.abort();
    }
  };

  /** Back to the empty page with every search option. */
  const reset = () => {
    draft.value = emptySearch();
    showToast(null);
    update(
      {
        search: null,
        depth: 1,
        refine: emptyRefinements(),
        tab: "teams",
        sort: null,
        reversed: false,
        teamsAs: "list",
        repeated: false,
        statsFormat: null,
        statsTable: "overview",
      },
      true,
    );
    start(null);
  };

  // the browser's back and forward, and links within the page
  watch(
    () => route.query,
    (query: LocationQuery) => {
      const parsed = parseScoutState(query);
      const ownFiles =
        running?.replays.some((id) => isLocalReplay(id)) ?? false;
      // Back to the offline session left last (from either the start page or an online search)
      if (!ownFiles && isOfflineLink(query) && leftOffline) {
        const back = leftOffline;
        leftOffline = null;
        start(null);
        running = back.search;
        scouting = null;
        localMode.value = true;
        for (const id of back.ids) {
          known.add(id);
        }
        for (const battle of back.battles) {
          knownBattles.add(battle);
        }
        appendBatch(back.games);
        state.value = { ...parsed, search: clone(back.search) };
        draft.value = {
          ...clone(back.search),
          replays: back.search.replays.filter((id) => !isLocalReplay(id)),
        };
        return;
      }
      if (sameQuery(toScoutQuery(parsed), toScoutQuery(state.value))) {
        return;
      }
      // a link cannot hold the replays of the visitor's own files, only that there were some
      const sameSession = ownFiles
        ? isOfflineLink(query)
        : sameSearch(parsed.search, linkableSearch(running));
      if (sameSession) {
        // the same search, shown otherwise; the Games read stay, an older entry of the history reads no less
        const reading = state.value.depth;
        const depth = deeper(parsed.depth, reading);
        state.value = {
          ...parsed,
          search: ownFiles && running ? clone(running) : parsed.search,
          depth,
        };
        if (depth !== parsed.depth) {
          writeUrl(false);
        } else if (depth !== reading) {
          void read();
        }
        return;
      }
      state.value = parsed;
      draft.value = parsed.search ? clone(parsed.search) : emptySearch();
      start(parsed.search);
    },
  );

  onMounted(() => {
    if (state.value.search) {
      start(state.value.search);
    }
  });
  onBeforeUnmount(() => {
    controller?.abort();
    clearTimeout(toastTimer);
    workerParser?.dispose();
  });

  // ------------------------------------------------------------ the filters, at once

  const compiledHas = computed(() => compile(state.value.refine.has));
  const compiledAgainst = computed(() => compile(state.value.refine.against));
  const parsedText = computed(() => parseText(state.value.refine.text));

  /** Filtered by every refinement except Formats, so Profile's Formats card respects Month/Opponent/etc. */
  const shownIgnoringFormats = computed(() => {
    const filter = state.value.refine;
    const has = compiledHas.value;
    const against = compiledAgainst.value;
    const text = parsedText.value;
    const hasText = text.mine.length > 0 || text.theirs.length > 0;
    const players = new Set(filter.players.map((name) => toId(name)));
    return loaded.value.filter((scouted) => {
      if (
        players.size > 0 &&
        (scouted.searched === null || !players.has(toId(scouted.searched)))
      ) {
        return false;
      }
      if (!opponentFits(filter.opponents, scouted.mine.opponent.alt)) {
        return false;
      }
      if (filter.outcome !== "any" && scouted.result !== filter.outcome) {
        return false;
      }
      if (
        filter.ended !== "any" &&
        scouted.game.details?.end !== filter.ended
      ) {
        return false;
      }
      if (
        filter.rated !== "any" &&
        (filter.rated === "rated") !== scouted.replay.game.rated
      ) {
        return false;
      }
      if (filter.source !== "any") {
        const tour = isSmogTours(scouted.game.id);
        if (filter.source === "smogtours" && !tour) {
          return false;
        }
        if (filter.source === "ladder" && tour) {
          return false;
        }
      }
      if (filter.minRating > 0 && scouted.game.rating < filter.minRating) {
        return false;
      }
      if (
        filter.month !== "" &&
        monthOfTime(scouted.replay.time) !== filter.month
      ) {
        return false;
      }
      if (
        !meets(scouted.mine.team, has) ||
        !meets(scouted.mine.opponent.team, against)
      ) {
        return false;
      }
      if (hasText && !meetsText(scouted.mine, text)) {
        return false;
      }
      return true;
    });
  });

  const shown = computed(() => {
    const formats = state.value.refine.formats;
    if (formats.length === 0) {
      return shownIgnoringFormats.value;
    }
    return shownIgnoringFormats.value.filter((scouted) =>
      formatFits(formats, scouted.game.format),
    );
  });

  const refinements = computed(() => countRefinements(state.value.refine));

  const gameSort = computed(() => effectiveSortFor(state.value, "games"));
  const teamSort = computed(() => effectiveSortFor(state.value, "teams"));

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
    const key = gameSort.value;
    const sign = state.value.reversed ? -1 : 1;
    return [...list].sort((a, b) => {
      if (key === "rating" && (a.game.rating === 0) !== (b.game.rating === 0)) {
        return a.game.rating === 0 ? 1 : -1;
      }
      let difference = 0;
      switch (key) {
        case "format": {
          difference = byText(
            formatName(a.game.format),
            formatName(b.game.format),
          );
          break;
        }
        case "player": {
          difference = byText(a.mine.alt, b.mine.alt);
          break;
        }
        case "rating": {
          difference = b.game.rating - a.game.rating;
          break;
        }
        case "views": {
          difference = b.game.views - a.game.views;
          break;
        }
        case "turns": {
          difference =
            (b.game.details?.turns ?? 0) - (a.game.details?.turns ?? 0);
          break;
        }
        default: {
          difference = b.game.time - a.game.time;
          break;
        }
      }
      if (difference !== 0) {
        return difference * sign;
      }
      return b.game.time - a.game.time;
    });
  });

  /** O(N) unique Team count so the header never triggers full Team merging on the Games/Stats tabs. */
  const teamCount = computed(() => countUniqueTeams(shown.value));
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
  const carriersOfMine = (pokemon: string[]) =>
    carriersOf(mySides.value, pokemon);
  const carriersOfTheirs = (pokemon: string[]) =>
    carriersOf(theirSides.value, pokemon);

  /** Hoisted per-side highlights so GameCards never re-allocate Maps on every render. */
  const hasHighlight = computed<Highlight>(() => {
    const marks: Highlight = new Map();
    for (const condition of state.value.refine.has.flat()) {
      if (!condition.exclude) {
        marks.set(toId(condition.on ?? condition.name), "has");
      }
    }
    return marks;
  });
  const againstHighlight = computed<Highlight>(() => {
    const marks: Highlight = new Map();
    for (const condition of state.value.refine.against.flat()) {
      if (!condition.exclude) {
        marks.set(toId(condition.on ?? condition.name), "against");
      }
    }
    return marks;
  });
  const highlight = computed<Highlight>(
    () => new Map([...againstHighlight.value, ...hasHighlight.value]),
  );

  /** A statistics row or a profile entry asks for the Games of Teams with these Conditions. */
  const require = (
    conditions: Condition[],
    about?: string,
    againstConditions?: Condition[],
  ) => {
    const nextRefine: Refinements = {
      ...state.value.refine,
      has:
        conditions.length > 0
          ? withConditionsInAll(state.value.refine.has, conditions)
          : state.value.refine.has,
      against:
        againstConditions && againstConditions.length > 0
          ? withConditionsInAll(state.value.refine.against, againstConditions)
          : state.value.refine.against,
    };
    update(
      {
        tab: "games",
        refine: nextRefine,
      },
      false,
      about
        ? `Showing Games ${withOrWithout(conditions)} ${about}`
        : "Filtered Games",
    );
  };

  /** Jumps to the Teams tab and expands the specific Team card. */
  const openTeam = (teamKeyValue: string) => {
    focusedTeamKey.value = teamKeyValue;
    update({ tab: "teams" });
  };

  const setOutcome = (outcome: Outcome) => refine({ outcome });

  /** A link of an offline session opened again: the files it had are not kept. */
  const filesGone = computed(
    () => isOfflineLink(route.query) && state.value.search === null,
  );

  return {
    state,
    draft,
    update,
    refine,
    clearRefinements,
    toast,
    undo,
    dismissToast,
    scout,
    openRecent,
    removeRecent,
    clearRecent,
    clearCache,
    importLocalFiles,
    localMode,
    filesGone,
    reset,
    loadOlder,
    loadAll,
    retry,
    stop,
    loading,
    progress,
    failure,
    paused,
    more,
    loaded,
    replayCount,
    oldestTime,
    formatOrder,
    recent,
    shown,
    shownIgnoringFormats,
    games,
    gameSort,
    teamSort,
    teamCount,
    teams,
    allTeams,
    sides,
    refinements,
    vocabulary,
    theirVocabulary,
    carriersOfMine,
    carriersOfTheirs,
    highlight,
    hasHighlight,
    againstHighlight,
    focusedTeamKey,
    openTeam,
    require,
    setOutcome,
    formatName,
    shortFormat,
    pageSize,
  };
};

export type ScoutView = ReturnType<typeof useScout>;
