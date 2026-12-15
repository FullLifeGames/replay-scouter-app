/**
 * Data model, filtering, sorting, and URL state for the modern Smogon Team Dump page.
 * Adapts each SmogonDumpResult into a Tournament `GameSide` so the shared ConditionPicker,
 * StatsTab, PokemonFocus, and vocabulary helpers work identically across all three main pages,
 * while preserving the complete original Pokepaste (EVs, IVs, Nature) and post metadata.
 */
import type { Pokemon as ApiPokemon } from "@/api";
import {
  conditionsText,
  parseConditions,
  type Conditions,
  type TeamsAs,
} from "@/tournament/filter";
import {
  buildTeam,
  toId,
  type Game,
  type GameSide,
  type Match,
  type MatchSide,
  type Pokemon,
  type Team,
} from "@/tournament/model";
import { compile, meets, meetsText, parseText } from "@/tournament/query";
import type { SmogonDumpResult } from "@/types/smogonDumpResult";
import { teamStringToPokemon } from "@/util/representationConverter";

export type DumpTab = "teams" | "stats";
export type DumpSortKey = "score" | "likes" | "date" | "author";

export interface DumpTeam {
  key: string;
  dumpId: string;
  formatId: string;
  title: string;
  author: string;
  postDate: string;
  /** Unix timestamp in seconds, or 0 if unparseable. */
  postTime: number;
  url: string;
  likes: number;
  score: number;
  rmt: boolean;
  tag: string;
  /** Full original Showdown Pokepaste including EVs, Natures, and IVs. */
  rawPaste: string;
  /** Complete parsed Pokemon entries (with EVs, IVs, Nature) for detailed rendering. */
  fullPokemon: ApiPokemon[];
  /** Shared Tournament model Team & GameSide so ConditionPicker and StatsTab work seamlessly. */
  team: Team;
  side: GameSide;
}

export interface DumpState {
  dumps: string[];
  text: string;
  has: Conditions;
  author: string;
  rmtOnly: boolean;
  minScore: number;
  minLikes: number;
  tab: DumpTab;
  sort: DumpSortKey;
  reversed: boolean;
  as: TeamsAs;
  statsFormat: string | null;
  statsTable: string;
}

export const dumpSortKeys: {
  key: DumpSortKey;
  label: string;
  usual: string;
  turned: string;
}[] = [
  {
    key: "score",
    label: "Score",
    usual: "highest first",
    turned: "lowest first",
  },
  { key: "likes", label: "Likes", usual: "most first", turned: "fewest first" },
  { key: "date", label: "Date", usual: "newest first", turned: "oldest first" },
  { key: "author", label: "Author", usual: "A to Z", turned: "Z to A" },
];

export const defaultDumpState = (): DumpState => ({
  dumps: [],
  text: "",
  has: [],
  author: "",
  rmtOnly: false,
  minScore: 0,
  minLikes: 0,
  tab: "teams",
  sort: "score",
  reversed: false,
  as: "list",
  statsFormat: null,
  statsTable: "overview",
});

/** Decodes common HTML entities scraped from Smogon forum posts without touching the DOM. */
export const decodeHtmlEntities = (text: string): string =>
  text
    .replaceAll(/&#(\d+);/g, (_, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 10)),
    )
    .replaceAll(/&#x([\da-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

const toModelPokemon = (mon: ApiPokemon): Pokemon => ({
  name: mon.formName || mon.name || "",
  item: mon.item ?? null,
  ability: mon.ability ?? null,
  tera: mon.teraType ?? null,
  moves: [...(mon.moves ?? [])],
  // Forum pastes have no recorded game lead
  lead: false,
  otherNames: mon.altNames ? [...mon.altNames] : [],
});

/** Converts raw Smogon Dump JSON entries into DumpTeam objects, keeping valid 6-Pokémon pastes. */
export const parseDumpEntries = (
  dumpId: string,
  entries: SmogonDumpResult[],
): DumpTeam[] => {
  // Always key by the dump file's canonical format (e.g. gen9ou) rather than raw Smogon subforum slugs
  const formatId = toId(dumpId.replace(/\.json$/i, ""));
  const result: DumpTeam[] = [];

  for (const [index, entry] of entries.entries()) {
    const parsed = teamStringToPokemon(entry.TeamString);
    if (parsed.length !== 6) {
      continue;
    }
    const effectiveFormat = formatId || toId(entry.Definition);
    const author =
      decodeHtmlEntities(entry.PostedBy || "Unknown").trim() || "Unknown";
    const title = decodeHtmlEntities(entry.TeamTitle?.trim() || "");
    const tag = decodeHtmlEntities(entry.TeamTag?.trim() || "");
    const team = buildTeam(parsed.map((mon) => toModelPokemon(mon)));
    const parsedTime = Date.parse(entry.PostDate);
    const postTime = Number.isFinite(parsedTime)
      ? Math.floor(parsedTime / 1000)
      : 0;
    const key = `${dumpId}:${entry.URL || index}:${index}`;

    const game = {
      id: key,
      format: effectiveFormat,
      time: postTime,
      decided: false,
      attributed: true,
      views: entry.Likes ?? 0,
      rating: entry.Koeffizient ?? 0,
    } as Game;

    const side = {
      alt: author,
      team,
      won: false,
      player: { key: toId(author), name: author },
      game,
    } as GameSide;
    const emptyOpponent = {
      alt: "",
      team: null,
      won: false,
      player: null,
      game,
      opponent: side,
    } as GameSide;
    side.opponent = emptyOpponent;
    game.sides = [side, emptyOpponent];
    game.left = side;
    game.right = emptyOpponent;

    const matchSide: MatchSide = {
      player: side.player,
      alts: [side.alt],
      teams: [team],
      wins: 0,
    };
    const emptyMatchSide: MatchSide = {
      player: null,
      alts: [],
      teams: [],
      wins: 0,
    };
    game.match = {
      key,
      threadId: 0,
      thread: null,
      day: Math.floor(postTime / 86_400),
      left: matchSide,
      right: emptyMatchSide,
      games: [game],
      formats: [effectiveFormat],
      decided: false,
    } satisfies Match;

    result.push({
      key,
      dumpId,
      formatId: effectiveFormat,
      title,
      author,
      postDate: entry.PostDate || "",
      postTime,
      url: entry.URL || "",
      likes: entry.Likes ?? 0,
      score: entry.Koeffizient ?? 0,
      rmt: Boolean(entry.RMT),
      tag,
      rawPaste: entry.TeamString.trim(),
      fullPokemon: parsed,
      team,
      side,
    });
  }
  return result;
};

// ---------------------------------------------------------------- filtering & sorting

export const filterDumpTeams = (
  teams: DumpTeam[],
  state: DumpState,
): DumpTeam[] => {
  const compiledHas = compile(state.has);
  const parsedText = parseText(state.text);
  const hasText = parsedText.mine.length > 0 || parsedText.theirs.length > 0;
  const authorId = toId(state.author);

  return teams.filter((entry) => {
    if (state.rmtOnly && !entry.rmt) {
      return false;
    }
    if (state.minScore > 0 && entry.score < state.minScore) {
      return false;
    }
    if (state.minLikes > 0 && entry.likes < state.minLikes) {
      return false;
    }
    if (authorId !== "" && !toId(entry.author).includes(authorId)) {
      return false;
    }
    if (!meets(entry.team, compiledHas)) {
      return false;
    }
    if (hasText && !meetsText(entry.side, parsedText)) {
      const meta = toId(
        `${entry.title} ${entry.author} ${entry.tag} ${entry.formatId}`,
      );
      const metaFits = parsedText.mine.every(
        (word) => meta.includes(word.id) !== word.exclude,
      );
      if (!metaFits) {
        return false;
      }
    }
    return true;
  });
};

export const sortDumpTeams = (
  teams: DumpTeam[],
  sort: DumpSortKey,
  reversed: boolean,
): DumpTeam[] => {
  const sign = reversed ? -1 : 1;
  return [...teams].sort((a, b) => {
    let difference = 0;
    switch (sort) {
      case "likes": {
        difference = b.likes - a.likes;
        break;
      }
      case "date": {
        difference = b.postTime - a.postTime;
        break;
      }
      case "author": {
        difference = a.author.localeCompare(b.author, "en", {
          sensitivity: "base",
        });
        break;
      }
      default: {
        difference = b.score - a.score;
        break;
      }
    }
    if (difference !== 0) {
      return difference * sign;
    }
    return b.score - a.score || b.likes - a.likes || b.postTime - a.postTime;
  });
};

export const countDumpFilters = (state: DumpState) =>
  (state.text.trim() ? 1 : 0) +
  state.has.flat().length +
  (state.author.trim() ? 1 : 0) +
  (state.rmtOnly ? 1 : 0) +
  (state.minScore > 0 ? 1 : 0) +
  (state.minLikes > 0 ? 1 : 0);

// ---------------------------------------------------------------- URL state

const firstString = (value: unknown) => {
  const entry = Array.isArray(value) ? value[0] : value;
  return typeof entry === "string" ? entry : "";
};

const listValues = (value: unknown) =>
  (Array.isArray(value) ? value : [value])
    .filter((entry): entry is string => typeof entry === "string")
    .flatMap((entry) => entry.split(","))
    .map((entry) => entry.trim())
    .filter(Boolean);

const dumpTabs = new Set<DumpTab>(["teams", "stats"]);
const dumpSorts = new Set<DumpSortKey>(["score", "likes", "date", "author"]);
const dumpAsValues = new Set<TeamsAs>(["list", "text", "json"]);

export const parseDumpState = (query: Record<string, unknown>): DumpState => {
  const state = defaultDumpState();
  state.dumps = [...new Set(listValues(query.d))];
  state.text = firstString(query.q).trim();
  state.has = parseConditions(firstString(query.has));
  state.author = firstString(query.by).trim();
  state.rmtOnly = firstString(query.rmt) === "1";

  const minScore = Number(firstString(query.mins));
  if (Number.isFinite(minScore) && minScore > 0) {
    state.minScore = minScore;
  }
  const minLikes = Number.parseInt(firstString(query.minl), 10);
  if (Number.isInteger(minLikes) && minLikes > 0) {
    state.minLikes = minLikes;
  }

  const tab = firstString(query.tab) as DumpTab;
  if (dumpTabs.has(tab)) {
    state.tab = tab;
  }
  const sort = firstString(query.sort) as DumpSortKey;
  if (dumpSorts.has(sort)) {
    state.sort = sort;
  }
  state.reversed = firstString(query.rev) === "1";
  const as = firstString(query.as) as TeamsAs;
  if (dumpAsValues.has(as)) {
    state.as = as;
  }
  state.statsFormat = firstString(query.sf) || null;
  state.statsTable = firstString(query.st) || "overview";
  return state;
};

export const toDumpQuery = (state: DumpState): Record<string, string> => {
  const query: Record<string, string> = {};
  const set = (key: string, value: string | null, usual = "") => {
    if (value !== null && value !== usual) {
      query[key] = value;
    }
  };
  set("d", state.dumps.join(","));
  set("q", state.text.trim());
  set("has", conditionsText(state.has));
  set("by", state.author.trim());
  set("rmt", state.rmtOnly ? "1" : "");
  set("mins", state.minScore > 0 ? String(state.minScore) : "");
  set("minl", state.minLikes > 0 ? String(state.minLikes) : "");
  set("tab", state.tab, "teams");
  set("sort", state.sort, "score");
  set("rev", state.reversed ? "1" : "");
  set("as", state.as, "list");
  set("sf", state.statsFormat);
  set("st", state.statsTable, "overview");
  return query;
};

// ---------------------------------------------------------------- cached fetching

const listUrl = "https://fulllifegames.com/Tools/SmogonDump/list.php";
const fileUrl = (id: string) =>
  `https://fulllifegames.com/Tools/SmogonDump/Teams/${id}`;

let cachedList: Promise<string[]> | null = null;
const cachedDumps = new Map<string, Promise<DumpTeam[]>>();

export const fetchDumpList = (): Promise<string[]> => {
  cachedList ??= fetch(listUrl)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Smogon Dump list answered ${response.status}`);
      }
      return response.json() as Promise<string[]>;
    })
    .catch((error) => {
      cachedList = null;
      throw error;
    });
  return cachedList;
};

export const fetchDumpTeams = (dumpId: string): Promise<DumpTeam[]> => {
  let promise = cachedDumps.get(dumpId);
  if (!promise) {
    promise = fetch(fileUrl(dumpId))
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Smogon Dump ${dumpId} answered ${response.status}`);
        }
        return response.json() as Promise<SmogonDumpResult[]>;
      })
      .then((entries) => parseDumpEntries(dumpId, entries))
      .catch((error) => {
        cachedDumps.delete(dumpId);
        throw error;
      });
    cachedDumps.set(dumpId, promise);
  }
  return promise;
};

export const resetDumpCache = () => {
  cachedList = null;
  cachedDumps.clear();
};

export const dumpTextExport = (teams: DumpTeam[]) =>
  teams
    .map(
      (entry) =>
        `${entry.score} Score, ${entry.likes} Likes, posted by ${entry.author}:\n${entry.url}\n\n${entry.rawPaste}`,
    )
    .join("\n\n\n");
