/**
 * The state of the Scouter page, all of it in the URL: what a search asks Showdown for (names, Formats,
 * replays, dates) and how the loaded Games are filtered and shown. Links of the Classic view
 * (`?name=…&tier=…&replays=…`) open the same search here.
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
export type ScoutTab = "games" | "teams" | "stats" | "profile";

/** What filters the loaded Games at once, without a request. */
export interface Refinements {
  /** Formats among the results. */
  formats: string[];
  /** Searched names, when several were searched. */
  players: string[];
  /** Part of the opponent's name. */
  opponent: string;
  has: Conditions;
  against: Conditions;
  outcome: Outcome;
  ended: Ended;
  rated: Rated;
}

export interface ScoutState {
  /** What was searched; null before the first search. */
  search: Search | null;
  refine: Refinements;
  tab: ScoutTab;
  sort: SortKey;
  reversed: boolean;
  teamsAs: TeamsAs;
  /** Only Teams brought to more than one Game. */
  repeated: boolean;
  statsFormat: string | null;
  statsTable: string;
}

export const emptySearch = (): Search => ({
  names: [],
  formats: [],
  replays: [],
  since: "",
  until: "",
});

export const emptyRefinements = (): Refinements => ({
  formats: [],
  players: [],
  opponent: "",
  has: [],
  against: [],
  outcome: "any",
  ended: "any",
  rated: "any",
});

export const defaultScoutState = (): ScoutState => ({
  search: null,
  refine: emptyRefinements(),
  tab: "games",
  sort: "date",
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

export const sameSearch = (a: Search | null, b: Search | null) =>
  JSON.stringify(a) === JSON.stringify(b);

export const countRefinements = (refine: Refinements) =>
  refine.formats.length +
  refine.players.length +
  (refine.opponent.trim() ? 1 : 0) +
  refine.has.flat().length +
  refine.against.flat().length +
  (refine.outcome === "any" ? 0 : 1) +
  (refine.ended === "any" ? 0 : 1) +
  (refine.rated === "any" ? 0 : 1);

// ---------------------------------------------------------------- the URL

const values = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value])
    .filter((entry): entry is string => typeof entry === "string")
    .flatMap((entry) => entry.split(","))
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "");

const first = (value: unknown) => values(value)[0] ?? "";

/** The parameter as it stands, commas included: Conditions use them. */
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

const tabs = new Set<ScoutTab>(["games", "teams", "stats", "profile"]);
// an old link's "table" opens the list
const teamsAsValues = new Set<TeamsAs>(["list", "text", "json"]);
const ends = new Set<Ended>(["faint", "forfeit", "timer"]);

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
  refine.formats = unique(values(query.in).map((id) => toId(id)));
  refine.players = unique(values(query.pl));
  refine.opponent = first(query.opp) || first(query.opponent);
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
  const search = state.search;
  if (search) {
    set("name", search.names.join(","));
    set("format", search.formats.join(","));
    set("replay", search.replays.join(","));
    set("from", search.since);
    set("to", search.until);
  }
  const refine = state.refine;
  set("in", refine.formats.join(","));
  set("pl", refine.players.join(","));
  set("opp", refine.opponent.trim());
  set("has", conditionsText(refine.has));
  set("vs", conditionsText(refine.against));
  set("res", refine.outcome, "any");
  set("end", refine.ended, "any");
  if (refine.rated !== "any") {
    query.rated = refine.rated === "rated" ? "1" : "0";
  }
  set("tab", state.tab, "games");
  set("sort", state.sort, "date");
  set("rev", state.reversed ? "1" : "");
  set("as", state.teamsAs, "list");
  set("rep", state.repeated ? "1" : "");
  set("sf", state.statsFormat);
  set("st", state.statsTable, "overview");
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

/** Puts a search first among the recent ones; the same search earlier is replaced. */
export const rememberSearch = (entry: RecentSearch) => {
  const list = [
    entry,
    ...readRecent().filter((other) => !sameSearch(other.search, entry.search)),
  ].slice(0, recentLimit);
  try {
    localStorage.setItem(recentKey, JSON.stringify(list));
  } catch {
    // no storage: the list lives only as long as the page
  }
  return list;
};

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
    return localStorage.getItem(viewChoiceKey) === "new" ? "new" : "classic";
  } catch {
    return "classic";
  }
};

export const rememberViewChoice = (choice: ViewChoice) => {
  try {
    localStorage.setItem(viewChoiceKey, choice);
  } catch {
    // no storage: the navbar's page stays the Classic view
  }
};
