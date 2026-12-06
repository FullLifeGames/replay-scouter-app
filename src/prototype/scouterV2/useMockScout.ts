// PROTOTYPE: the state of one mock scouting. A search "loads" the saved Games of a player newest first,
// 200 at a time, as the real page would read them from Showdown; every other filter works on what is loaded.
import type { Condition } from "@/tournament/filter";
import { token, toId, type Team } from "@/tournament/model";
import { formatsOf, scouted, teamsOf, type ScoutGame } from "./mock";

export type Tab = "games" | "teams" | "stats" | "profile";
export type Outcome = "any" | "won" | "lost";
export type Ended = "any" | "faint" | "forfeit" | "timer";
export type Rated = "any" | "rated" | "unrated";

const pageSize = 200;

const fits = (team: Team | null, conditions: Condition[]) =>
  conditions.every((condition) => {
    const present = team?.tokens.has(token(condition.kind, condition.name, condition.on)) ?? false;
    return condition.exclude ? !present : present;
  });

export const useMockScout = (startName = "", startFormats: string[] = []) => {
  // what a search asks Showdown for
  const names = ref<string[]>(startName ? [startName] : []);
  const formats = ref<string[]>(startFormats);
  const links = ref<string[]>([]);
  const since = ref("");
  const until = ref("");
  const searched = ref<{ names: string[]; formats: string[]; links: string[]; since: string; until: string } | null>(null);

  // loading, as the real page would do it
  const target = ref(0);
  const loaded = ref(0);
  let timer: ReturnType<typeof setInterval> | undefined;

  const available = computed<ScoutGame[]>(() => {
    if (!searched.value) {
      return [];
    }
    const wanted = searched.value.formats;
    const from = searched.value.since ? Date.parse(searched.value.since) / 1000 : 0;
    const to = searched.value.until ? Date.parse(searched.value.until) / 1000 + 86_400 : Infinity;
    return searched.value.names
      .flatMap((name) => scouted[toId(name)] ?? [])
      .filter((game) => wanted.length === 0 || wanted.includes(game.raw.formatid))
      .filter((game) => game.raw.uploadtime >= from && game.raw.uploadtime < to)
      .sort((a, b) => b.raw.uploadtime - a.raw.uploadtime);
  });

  const loading = computed(() => loaded.value < Math.min(target.value, available.value.length));

  const run = () => {
    clearInterval(timer);
    timer = setInterval(() => {
      const until = Math.min(target.value, available.value.length);
      loaded.value = Math.min(until, loaded.value + 17);
      if (loaded.value >= until) {
        clearInterval(timer);
      }
    }, 110);
  };

  const scout = () => {
    searched.value = {
      names: [...names.value],
      formats: [...formats.value],
      links: [...links.value],
      since: since.value,
      until: until.value,
    };
    formatOrder.value = [];
    loaded.value = 0;
    target.value = pageSize;
    run();
  };
  const loadOlder = () => {
    target.value += pageSize;
    run();
  };
  const loadAll = () => {
    target.value = Number.MAX_SAFE_INTEGER;
    run();
  };
  const cancel = () => {
    clearInterval(timer);
    target.value = loaded.value;
  };
  onBeforeUnmount(() => clearInterval(timer));

  const games = computed(() => available.value.slice(0, loaded.value));

  /** The Formats of the results in a fixed order: set when the first page is read, later ones added at the end. */
  const formatOrder = ref<string[]>([]);
  watch(loading, (now) => {
    if (!now && games.value.length > 0) {
      const known = new Set(formatOrder.value);
      formatOrder.value = [
        ...formatOrder.value,
        ...formatsOf(games.value).map((row) => row.key).filter((format) => !known.has(format)),
      ];
    }
  });
  const older = computed(() => available.value.length - loaded.value);

  // refinements: instant, on the loaded Games
  const resultFormats = ref<string[]>([]);
  const opponent = ref("");
  const has = ref<Condition[]>([]);
  const against = ref<Condition[]>([]);
  const outcome = ref<Outcome>("any");
  const ended = ref<Ended>("any");
  const rated = ref<Rated>("any");
  const tab = ref<Tab>("games");

  const shown = computed(() =>
    games.value.filter(
      (game) =>
        (resultFormats.value.length === 0 || resultFormats.value.includes(game.raw.formatid)) &&
        (!opponent.value || toId(game.theirs.alt).includes(toId(opponent.value))) &&
        fits(game.mine.team, has.value) &&
        fits(game.theirs.team, against.value) &&
        (outcome.value === "any" || game.result === outcome.value) &&
        (ended.value === "any" || game.raw.end === ended.value) &&
        (rated.value === "any" || (rated.value === "rated") === (game.raw.rating !== null)),
    ),
  );
  const teams = computed(() => teamsOf(shown.value));

  const refined = computed(
    () =>
      resultFormats.value.length +
      (opponent.value ? 1 : 0) +
      has.value.length +
      against.value.length +
      (outcome.value === "any" ? 0 : 1) +
      (ended.value === "any" ? 0 : 1) +
      (rated.value === "any" ? 0 : 1),
  );
  const clearRefinements = () => {
    resultFormats.value = [];
    opponent.value = "";
    has.value = [];
    against.value = [];
    outcome.value = "any";
    ended.value = "any";
    rated.value = "any";
  };

  const require = (conditions: Condition[]) => {
    has.value = [...has.value, ...conditions];
    tab.value = "games";
  };

  return {
    names,
    formats,
    links,
    since,
    until,
    searched,
    formatOrder,
    scout,
    loadOlder,
    loadAll,
    cancel,
    loading,
    loaded,
    available,
    older,
    games,
    resultFormats,
    opponent,
    has,
    against,
    outcome,
    ended,
    rated,
    tab,
    shown,
    teams,
    refined,
    clearRefinements,
    require,
    pageSize,
  };
};

export type MockScout = ReturnType<typeof useMockScout>;
