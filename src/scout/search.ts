/**
 * The state of the Scouter page, all of it in the URL: what a search asks Showdown for (names, Formats,
 * replays, dates) and how the loaded Games are filtered and shown. Links of the Classic view
 * (`?name=…&tier=…&replays=…`) open the same search here, and Teams is the default tab just like the
 * Classic Replay Scouter.
 */
import {
  conditionsText,
  parseConditions,
  replayIdOf,
  sortKeys,
  type Conditions,
  type Outcome,
  type SortKey,
  type TeamsAs,
} from "@/tournament/filter";
import { toId } from "@/tournament/model";

/** What starts a search: each change needs Scout. */
export interface Search {
  names: string[];
  formats: string[];
  /** Replay ids, read in full whatever else the search asks for. */
  replays: string[];
  /** "2026-01-31" or "". */
  since: string;
  until: string;
}

export type Ended = "any" | "faint" | "forfeit" | "timer";
export type Rated = "any" | "rated" | "unrated";
export type ReplaySource = "any" | "smogtours" | "ladder";
export type ScoutTab = "teams" | "games" | "stats" | "profile";

/** What filters the loaded Games at once, without a request. */
export interface Refinements {
  /** Instant free-text query across Pokémon, moves, items, abilities, opponent ("vs", "-"). */
  text: string;
  /** Formats among the results: "gen9ou" keeps only the chosen ones, "-gen9ou" leaves its Games out. */
  formats: string[];
  /** Searched names, when several were searched. */
  players: string[];
  /**
   * Opponents, each a name or a part of one: the Games against any of them are kept; "-name" leaves
   * the Games against that name out ("-FLG": every Game but the ones against FLG).
   */
  opponents: string[];
  has: Conditions;
  against: Conditions;
  outcome: Outcome;
  ended: Ended;
  rated: Rated;
  /** Server source: SmogTours tournament server or regular Showdown ladder. */
  source: ReplaySource;
  /** Minimum match ELO rating (0 = any). */
  minRating: number;
  /** Single month filter ("2026-11") set by clicking the Profile activity chart, or "". */
  month: string;
}

/** How far a search is read: pages of replays, newest first, or all of them. */
export type Depth = number | "all";

/** The deeper of two depths. */
export const deeper = (a: Depth, b: Depth): Depth =>
  a === "all" || b === "all" ? "all" : Math.max(a, b);

export interface ScoutState {
  /** What was searched; null before the first search. */
  search: Search | null;
  /** How far the search is read: a link, the browser's Back and a reload read as far again. */
  depth: Depth;
  refine: Refinements;
  tab: ScoutTab;
  /** Explicit sort chosen by the visitor; null uses each tab's natural default (Teams: games, Games: date). */
  sort: SortKey | null;
  reversed: boolean;
  teamsAs: TeamsAs;
  /** Only Teams brought to more than one Game. */
  repeated: boolean;
  statsFormat: string | null;
  statsTable: string;
}

export const gameSortKeys: SortKey[] = [
  "date",
  "rating",
  "turns",
  "format",
  "player",
  "views",
];
export const teamSortKeys: SortKey[] = [
  "games",
  "date",
  "winrate",
  "rating",
  "format",
  "player",
];

export const defaultSortFor = (tab: ScoutTab): SortKey =>
  tab === "teams" ? "games" : "date";

export const effectiveSortFor = (state: ScoutState, tab: ScoutTab): SortKey => {
  const allowed = tab === "teams" ? teamSortKeys : gameSortKeys;
  if (state.sort !== null && allowed.includes(state.sort)) {
    return state.sort;
  }
  return defaultSortFor(tab);
};

export const emptySearch = (): Search => ({
  names: [],
  formats: [],
  replays: [],
  since: "",
  until: "",
});

export const emptyRefinements = (): Refinements => ({
  text: "",
  formats: [],
  players: [],
  opponents: [],
  has: [],
  against: [],
  outcome: "any",
  ended: "any",
  rated: "any",
  source: "any",
  minRating: 0,
  month: "",
});

export const defaultScoutState = (): ScoutState => ({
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
});

/** A search asks for something: a name, a Format or a replay. */
export const canSearch = (search: Search) =>
  search.names.length > 0 ||
  search.formats.length > 0 ||
  search.replays.length > 0;

export const localReplayPrefix = "local-";

/** Whether a replay came from the visitor's own uploaded file rather than Showdown. */
export const isLocalReplay = (id: string) => id.startsWith(localReplayPrefix);

/** Whether a link can hold a replay: a real Showdown id, never an uploaded local file ("local-…"). */
export const isLinkableReplay = (id: string) =>
  !isLocalReplay(id) && replayIdOf(id) !== null;

/**
 * The part of a search that a link can hold; null for offline file sessions (whose Games cannot be
 * fetched back from a URL, even when scoped to a player name).
 */
export const linkableSearch = (search: Search | null): Search | null => {
  if (!search || search.replays.some((id) => isLocalReplay(id))) {
    return null;
  }
  const linkable = {
    ...search,
    replays: search.replays.filter((id) => isLinkableReplay(id)),
  };
  return canSearch(linkable) ? linkable : null;
};

const normalizedList = (items: string[]) =>
  items.map((item) => toId(item)).sort();

const normalizedRaw = (items: string[]) =>
  items.map((item) => item.trim().toLowerCase()).sort();

const sameArray = (left: string[], right: string[]) =>
  left.length === right.length &&
  left.every((value, index) => value === right[index]);

/** Order-insensitive search equality so "a + b" and "b + a" count as the same search. */
export const sameSearch = (a: Search | null, b: Search | null): boolean => {
  if (a === b) {
    return true;
  }
  if (a === null || b === null) {
    return false;
  }
  if (a.since !== b.since || a.until !== b.until) {
    return false;
  }
  return (
    sameArray(normalizedList(a.names), normalizedList(b.names)) &&
    sameArray(normalizedList(a.formats), normalizedList(b.formats)) &&
    sameArray(normalizedRaw(a.replays), normalizedRaw(b.replays))
  );
};

/** A link of an offline session: of replay files from the visitor's computer, which it cannot hold. */
export const isOfflineLink = (query: Record<string, unknown>) =>
  first(query.local) === "1";

// ---------------------------------------------------------------- Formats

/** Whether a Game of this Format stays: see `Refinements.formats`. */
export const formatFits = (formats: string[], format: string) => {
  if (formats.includes(`-${format}`)) {
    return false;
  }
  const kept = formats.filter((entry) => !entry.startsWith("-"));
  return kept.length === 0 || kept.includes(format);
};

/** The Formats after a click on one: a click keeps it or lets it go, with `exclude` it is left out or let go. */
export const toggledFormat = (
  formats: string[],
  format: string,
  exclude: boolean,
) => {
  const entry = exclude ? `-${format}` : format;
  const others = formats.filter(
    (other) => other !== format && other !== `-${format}`,
  );
  return formats.includes(entry) ? others : [...others, entry];
};

// ---------------------------------------------------------------- opponents

const opponentId = (entry: string) => toId(entry.replace(/^-/, ""));

/** The opponents with this one added once: to keep (`name`) or to leave out (`-name`), the newest choice winning. */
export const withOpponent = (
  opponents: string[],
  name: string,
  exclude: boolean,
) => {
  const trimmed = name.trim();
  const id = toId(trimmed);
  if (id === "") {
    return opponents;
  }
  return [
    ...opponents.filter((entry) => opponentId(entry) !== id),
    exclude ? `-${trimmed}` : trimmed,
  ];
};

/** Whether a Game against this opponent stays: see `Refinements.opponents`. Parts of names count, as with "vs" in the quick filter. */
export const opponentFits = (opponents: string[], opponent: string) => {
  const id = toId(opponent);
  let kept = false;
  let keeping = false;
  for (const entry of opponents) {
    const wanted = opponentId(entry);
    if (wanted === "") {
      continue;
    }
    if (entry.trim().startsWith("-")) {
      if (id.includes(wanted)) {
        return false;
      }
    } else {
      keeping = true;
      kept ||= id.includes(wanted);
    }
  }
  return !keeping || kept;
};

export const countRefinements = (refine: Refinements) =>
  (refine.text.trim() ? 1 : 0) +
  refine.formats.length +
  refine.players.length +
  refine.opponents.length +
  refine.has.flat().length +
  refine.against.flat().length +
  (refine.outcome === "any" ? 0 : 1) +
  (refine.ended === "any" ? 0 : 1) +
  (refine.rated === "any" ? 0 : 1) +
  (refine.source === "any" ? 0 : 1) +
  (refine.minRating > 0 ? 1 : 0) +
  (refine.month ? 1 : 0);

// ---------------------------------------------------------------- the URL

const values = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value])
    .filter((entry): entry is string => typeof entry === "string")
    .flatMap((entry) => entry.split(","))
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "");

const first = (value: unknown) => values(value)[0] ?? "";

/** The parameter as it stands, commas included: Conditions and free text use them. */
const whole = (value: unknown) => {
  const entry = Array.isArray(value) ? value[0] : value;
  return typeof entry === "string" ? entry : "";
};

const unique = (list: string[]) => [...new Set(list)];

/** "2026-01-31" from a date the Classic view or this page wrote; "" for anything else. */
const day = (text: string) => {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(text);
  return match ? match[1] : "";
};

const monthValue = (text: string) => {
  const match = /^(\d{4}-\d{2})$/.exec(text.trim());
  return match ? match[1] : "";
};

const tabs = new Set<ScoutTab>(["teams", "games", "stats", "profile"]);
// an old link's "table" opens the list
const teamsAsValues = new Set<TeamsAs>(["list", "text", "json"]);
const ends = new Set<Ended>(["faint", "forfeit", "timer"]);
const sources = new Set<ReplaySource>(["smogtours", "ladder"]);

/** The state a URL query describes, the Classic view's parameters included. */
export const parseScoutState = (query: Record<string, unknown>): ScoutState => {
  const state = defaultScoutState();
  const search: Search = {
    names: unique(values(query.name)),
    formats: unique(
      [...values(query.format), ...values(query.tier)].map((id) => toId(id)),
    ),
    replays: unique(
      [...values(query.replay), ...values(query.replays)]
        .map((text) => replayIdOf(text))
        .filter((id): id is string => id !== null),
    ),
    since: day(first(query.from) || first(query.minimum)),
    until: day(first(query.to) || first(query.maximum)),
  };
  state.search = canSearch(search) ? search : null;

  const refine = state.refine;
  refine.text = whole(query.q).trim();
  refine.formats = unique(
    values(query.in).map((id) =>
      id.startsWith("-") ? `-${toId(id)}` : toId(id),
    ),
  );
  refine.players = unique(values(query.pl));
  // Classic view links call them "opponent"
  const opponents =
    values(query.opp).length > 0 ? values(query.opp) : values(query.opponent);
  refine.opponents = [];
  for (const entry of opponents) {
    refine.opponents = withOpponent(
      refine.opponents,
      entry.replace(/^-/, ""),
      entry.startsWith("-"),
    );
  }
  refine.has = parseConditions(whole(query.has));
  refine.against = parseConditions(whole(query.vs));
  const outcome = first(query.res);
  if (outcome === "won" || outcome === "lost") {
    refine.outcome = outcome;
  }
  const ended = first(query.end) as Ended;
  if (ends.has(ended)) {
    refine.ended = ended;
  }
  const rated = first(query.rated);
  if (rated === "1" || rated === "0") {
    refine.rated = rated === "1" ? "rated" : "unrated";
  }
  const source = first(query.src) as ReplaySource;
  if (sources.has(source)) {
    refine.source = source;
  }
  const minRating = Number.parseInt(first(query.minr), 10);
  if (Number.isInteger(minRating) && minRating > 0) {
    refine.minRating = minRating;
  }
  refine.month = monthValue(first(query.mo));

  const tab = first(query.tab) as ScoutTab;
  if (tabs.has(tab)) {
    state.tab = tab;
  }
  const sort = sortKeys.find((entry) => entry.key === first(query.sort));
  if (sort) {
    state.sort = sort.key;
  }
  state.reversed = first(query.rev) === "1";
  const teamsAs = first(query.as) as TeamsAs;
  if (teamsAsValues.has(teamsAs)) {
    state.teamsAs = teamsAs;
  } else if (first(query.grouped) === "false") {
    // the Classic view's ungrouped list is the Games tab
    state.tab = tabs.has(tab) ? tab : "games";
  }
  state.repeated = first(query.rep) === "1";
  state.statsFormat = first(query.sf) || null;
  state.statsTable = first(query.st) || "overview";
  const pages = first(query.pages);
  state.depth =
    pages === "all" ? "all" : Math.max(1, Number.parseInt(pages, 10) || 1);
  return state;
};

/** The shortest URL query for a state: defaults are left out. */
export const toScoutQuery = (state: ScoutState): Record<string, string> => {
  const query: Record<string, string> = {};
  const set = (key: string, value: string | null, usual = "") => {
    if (value !== null && value !== usual) {
      query[key] = value;
    }
  };
  const search = linkableSearch(state.search);
  if (search) {
    set("name", search.names.join(","));
    set("format", search.formats.join(","));
    set("replay", search.replays.join(","));
    set("from", search.since);
    set("to", search.until);
    set("pages", String(state.depth), "1");
  } else if (state.search?.replays.some((id) => isLocalReplay(id))) {
    // the visitor's own files: the link cannot bring them back, but says they were there
    query.local = "1";
  }
  const refine = state.refine;
  set("q", refine.text.trim());
  set("in", refine.formats.join(","));
  set("pl", refine.players.join(","));
  set("opp", refine.opponents.join(","));
  set("has", conditionsText(refine.has));
  set("vs", conditionsText(refine.against));
  set("res", refine.outcome, "any");
  set("end", refine.ended, "any");
  if (refine.rated !== "any") {
    query.rated = refine.rated === "rated" ? "1" : "0";
  }
  set("src", refine.source, "any");
  if (refine.minRating > 0) {
    query.minr = String(refine.minRating);
  }
  set("mo", refine.month);
  set("tab", state.tab, "teams");
  if (state.sort !== null) {
    query.sort = state.sort;
  }
  set("rev", state.reversed ? "1" : "");
  set("as", state.teamsAs, "list");
  set("rep", state.repeated ? "1" : "");
  set("sf", state.statsFormat);
  set("st", state.statsTable, "overview");
  return query;
};

/** Converts the current v2 search back into Classic view query parameters so switching views keeps the search. */
export const toClassicQuery = (
  search: Search | null,
  refine: Refinements,
): Record<string, string | string[]> => {
  search = linkableSearch(search);
  if (!search) {
    return {};
  }
  const query: Record<string, string | string[]> = {};
  if (search.names.length > 0) {
    query.name = search.names.join(",");
  }
  if (search.formats.length > 0) {
    query.tier = search.formats.join(",");
  }
  if (search.replays.length > 0) {
    query.replays = search.replays
      .map((id) => `https://replay.pokemonshowdown.com/${id}`)
      .join(",");
  }
  if (search.since) {
    query.minimum = search.since;
  }
  if (search.until) {
    query.maximum = search.until;
  }
  // the Classic view has no way to leave an opponent out
  const kept = refine.opponents.filter((entry) => !entry.startsWith("-"));
  if (kept.length > 0) {
    query.opponent = kept.length === 1 ? kept[0] : kept;
  }
  return query;
};

// ---------------------------------------------------------------- recent searches

export interface RecentSearch {
  search: Search;
  /** When it ran, in milliseconds. */
  at: number;
  games: number;
  /** The Pokémon of the Team brought most, for the card. */
  team: string[];
  won?: number;
  lost?: number;
}

export const recentKey = "scouter.recent";
export const recentLimit = 10;

export const readRecent = (): RecentSearch[] => {
  try {
    const stored = JSON.parse(
      localStorage.getItem(recentKey) ?? "[]",
    ) as unknown;
    return Array.isArray(stored) ? (stored as RecentSearch[]) : [];
  } catch {
    return [];
  }
};

const writeRecent = (list: RecentSearch[]) => {
  try {
    localStorage.setItem(recentKey, JSON.stringify(list));
  } catch {
    // no storage: the list lives only as long as the page
  }
  return list;
};

/** Puts a search first among the recent ones; the same search earlier is replaced. */
export const rememberSearch = (entry: RecentSearch) =>
  writeRecent(
    [
      entry,
      ...readRecent().filter(
        (other) => !sameSearch(other.search, entry.search),
      ),
    ].slice(0, recentLimit),
  );

/** Removes one search from the recent list. */
export const removeRecentSearch = (target: Search) =>
  writeRecent(
    readRecent().filter((other) => !sameSearch(other.search, target)),
  );

/** Clears all recent searches. */
export const clearRecentSearches = () => writeRecent([]);

/** "soulwind + vk · Gen 9 OU", for a recent search's card and the page's heading. */
export const searchLabel = (
  search: Search,
  formatName: (id: string) => string,
) =>
  [
    search.names.join(" + "),
    search.formats.map((id) => formatName(id)).join(", "),
    search.replays.length > 0
      ? `${search.replays.length} ${search.replays.length === 1 ? "replay" : "replays"}`
      : "",
  ]
    .filter((part) => part !== "")
    .join(" · ");

// ---------------------------------------------------------------- Classic or new

/** The Scouter page the visitor chose last: the Classic view or this page. */
export const viewChoiceKey = "scouter.view";
export type ViewChoice = "classic" | "new";

export const readViewChoice = (): ViewChoice => {
  try {
    return localStorage.getItem(viewChoiceKey) === "classic"
      ? "classic"
      : "new";
  } catch {
    return "new";
  }
};

export const rememberViewChoice = (choice: ViewChoice) => {
  try {
    localStorage.setItem(viewChoiceKey, choice);
  } catch {
    // no storage: falls back to the default new Scouter view
  }
};
