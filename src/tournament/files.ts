/**
 * The files the collector writes into Matches/ each night, as they come over the wire
 * (docs/adr/0001-tournament-data-as-static-files.md). Every file carries a version; days are whole
 * days since 1970-01-01 (UTC), indices point into the tables of the same file and -1 means "none".
 */

export const fileVersion = 1;

/** The collector's output on the site; the dev server proxies it, as the site sends no CORS header. */
export const tournamentTeamsUrl: string =
  import.meta.env.VITE_TOURNAMENT_TEAMS_URL ??
  "https://fulllifegames.com/Tools/TournamentTeams/";

export const matchesUrl: string =
  import.meta.env.VITE_TOURNAMENT_MATCHES_URL ??
  `${tournamentTeamsUrl}Matches/`;

export interface FormatEntry {
  id: string;
  name: string;
  games: number;
  matches: number;
  lastDay: number;
}

export interface IndexFile {
  v: number;
  generated: string;
  formats: FormatEntry[];
}

export type ThreadRow = [
  id: number,
  round: string,
  day: number,
  matches: number,
  matchesWithGames: number,
];

export interface TournamentEntry {
  id: string;
  name: string;
  category: number;
  year: number | null;
  forum: string | null;
  games: number;
  formats: [format: number, games: number][];
  threads: ThreadRow[];
}

export interface TournamentsFile {
  v: number;
  categories: string[];
  formats: string[];
  tournaments: TournamentEntry[];
}

export type PlayerRow = [
  key: string,
  name: string,
  alts: string[],
  formats: [format: number, games: number][],
];

export interface PlayersFile {
  v: number;
  formats: string[];
  players: PlayerRow[];
}

export type PokemonRow = [
  species: number,
  item: number,
  ability: number,
  tera: number,
  moves: number[],
  lead: number,
  otherNames?: number[],
];

export type GameRow = [
  replayId: string,
  format: number,
  uploadTime: number,
  alt1: string,
  alt2: string,
  winner: number,
  team1: number,
  team2: number,
  sideOfPlayerA: number,
  views: number,
  rating: number,
  details?: DetailsRow,
];

/**
 * The details of a Game, once the collector read its replay with a scouter that reads them:
 * `[turns, end, team preview, side 1, side 2]`, the end an index into `gameEnds`.
 */
export type DetailsRow = [
  turns: number,
  end: number,
  teamPreview: number,
  side1: SideDetailsRow,
  side2: SideDetailsRow,
];

/**
 * One side of a Game's details, species indices: the leads, the Pokémon brought, the faints with
 * their turn, then `[species, tera type, turn]` if the side terastallized.
 */
export type SideDetailsRow =
  | [leads: number[], brought: number[], faints: [number, number][]]
  | [
      leads: number[],
      brought: number[],
      faints: [number, number][],
      tera: [species: number, tera: number, turn: number],
    ];

export type MatchRow = [
  thread: number,
  playerA: number,
  playerB: number,
  winner: number,
  day: number,
  games: number[],
];

/** Matches/Formats/<format id>.json and Matches/Tournaments/<tournament id>.json. */
export interface MatchesFile {
  v: number;
  formats: string[];
  players: [key: string, name: string][];
  species: string[];
  items: string[];
  abilities: string[];
  teras: string[];
  moves: string[];
  teams: PokemonRow[][];
  games: GameRow[];
  matches: MatchRow[];
}

/** Reads a file of Matches/ from `base`, its address. */
export const readFile = async <T extends { v: number }>(
  path: string,
  base: string = matchesUrl,
): Promise<T> => {
  const response = await fetch(base + path);
  if (!response.ok) {
    throw new Error(`${path} answered with ${response.status}`);
  }
  const file = (await response.json()) as T;
  if (file.v !== fileVersion) {
    throw new Error(
      `${path} has version ${file.v}, this page reads version ${fileVersion}: reload the page`,
    );
  }
  return file;
};

const requests = new Map<string, Promise<unknown>>();

/** Fetches a file of Matches/ once per visit; a failed request is forgotten, so the next call tries again. */
export const fetchFile = <T extends { v: number }>(
  path: string,
): Promise<T> => {
  const known = requests.get(path);
  if (known) {
    return known as Promise<T>;
  }
  const request = readFile<T>(path);
  requests.set(path, request);
  request.catch(() => requests.delete(path));
  return request;
};

export const loadIndex = () => fetchFile<IndexFile>("index.json");

export const loadTournaments = () =>
  fetchFile<TournamentsFile>("tournaments.json");

export const loadPlayers = () => fetchFile<PlayersFile>("players.json");

export const formatPath = (id: string) =>
  `Formats/${encodeURIComponent(id)}.json`;

export const loadFormat = (id: string) =>
  fetchFile<MatchesFile>(formatPath(id));

export const loadTournament = (id: string) =>
  fetchFile<MatchesFile>(`Tournaments/${encodeURIComponent(id)}.json`);
