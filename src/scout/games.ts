/**
 * Read replays as Games of the Tournament model, so that the Tournament Teams components show them: one
 * Game per replay, without a Tournament, and the sides the search is about. A search for names is about
 * the sides those names played; a search without names (a Format, pasted replays) is about both sides.
 */
import {
  findSide,
  mergeTeams,
  teamKey,
  type ScoutPokemon,
  type ScoutSide,
  type Side,
} from "@fulllifegames/replay-scout";
import {
  buildTeam,
  monthOfTime,
  toId,
  type Faint,
  type Game,
  type GameSide,
  type Match,
  type MatchSide,
  type Pokemon,
  type SideDetails,
  type Team,
} from "@/tournament/model";
import type { TeamUse } from "@/tournament/query";
import { allowsTera } from "@/util/formats";
import type { ReadReplay } from "./store";

export type Result = "won" | "lost" | "none";

/** A Game seen from one side the search is about. */
export interface ScoutedGame {
  replay: ReadReplay;
  game: Game;
  /** The side the search is about. */
  mine: GameSide;
  /** That side in the log. */
  side: Side;
  /** The searched name that played it; null for a side of a search without names. */
  searched: string | null;
  /** The Team's key: Format, species, and the leads where the Game had no Team Preview. */
  teamKey: string;
  result: Result;
}

/** Whether a replay was played on the SmogTours tournament server. */
export const isSmogTours = (replayId: string) =>
  replayId.toLowerCase().startsWith("smogtours-");

/**
 * How many Pokémon on `side` remained unfainted at the end of the Game, or null when the Game
 * has no faint details or no team.
 */
export const remainingOf = (side: GameSide): number | null => {
  const details = side.game.details;
  const team = side.team;
  if (!details || !team || team.pokemon.length === 0) {
    return null;
  }
  const sideIndex = side.game.sides[0] === side ? 0 : 1;
  const fainted = details.faints.filter(
    (faint) => faint.side === sideIndex,
  ).length;
  return Math.max(0, team.pokemon.length - fainted);
};

/** Several values the log showed for one slot, as the Tournament model writes them: "Leftovers | Sitrus Berry". */
const joined = (values: string[]) =>
  values.length > 0 ? [...new Set(values)].join(" | ") : null;

const toPokemon = (mon: ScoutPokemon): Pokemon => ({
  name: mon.species,
  item: joined(mon.items),
  ability: joined(mon.abilities),
  tera: joined(mon.teraTypes),
  moves: [...mon.moves],
  lead: mon.lead,
  otherNames: mon.forme && mon.forme !== mon.species ? [mon.forme] : [],
});

/** A Team as one Game or several showed it, the leads first. */
export const teamOf = (team: readonly ScoutPokemon[]): Team | null =>
  team.length > 0
    ? buildTeam(
        team
          .map((mon) => toPokemon(mon))
          .sort((a, b) => Number(b.lead) - Number(a.lead)),
      )
    : null;

const detailsOf = (side: ScoutSide): SideDetails => ({
  leads: side.team.filter((mon) => mon.lead).map((mon) => mon.species),
  brought: side.team.filter((mon) => mon.brought).map((mon) => mon.species),
  tera: side.tera ? { ...side.tera } : null,
});

const indexOf = (side: Side) => (side === "p1" ? 0 : 1);

/** The sides the search is about: those of the searched names, else (no names, or a pasted replay of others) both. */
const sidesFor = (
  replay: ReadReplay,
  names: string[],
  pasted: boolean,
): { side: Side; searched: string | null }[] => {
  if (names.length > 0) {
    const found: { side: Side; searched: string | null }[] = [];
    for (const name of names) {
      const side = findSide(replay.game, name);
      if (side && !found.some((entry) => entry.side === side)) {
        found.push({ side, searched: name });
      }
    }
    if (found.length > 0 || !pasted) {
      return found;
    }
  }
  return [
    { side: "p1", searched: null },
    { side: "p2", searched: null },
  ];
};

/** Ensures the Team key uses the same canonical format id as `game.format`. */
const canonicalTeamKey = (
  format: string,
  read: ReadReplay["game"],
  scoutSide: ScoutSide,
) => {
  const raw = teamKey(read, scoutSide);
  const pipe = raw.indexOf("|");
  return pipe === -1 ? raw : `${format}${raw.slice(pipe)}`;
};

/**
 * A read replay as a Game, with the sides the search is about: none when a searched replay has none of
 * the names (the site found it by an old name the log does not show).
 */
export const scoutedGames = (
  replay: ReadReplay,
  names: string[],
  pasted = false,
): ScoutedGame[] => {
  const read = replay.game;
  const sides = [...read.sides].sort(
    (a, b) => indexOf(a.side) - indexOf(b.side),
  );
  const asked = sidesFor(replay, names, pasted);
  if (asked.length === 0 || sides.length < 2) {
    return [];
  }

  const format = replay.formatId || read.formatId;
  const sideMaxRating = Math.max(0, ...sides.map((side) => side.rating ?? 0));
  const rating =
    typeof replay.rating === "number" && replay.rating > 0
      ? replay.rating
      : sideMaxRating;

  const game = {
    id: replay.id,
    format,
    time: replay.time,
    decided: read.winner !== null,
    attributed: true,
    views: replay.views,
    rating,
    details: {
      turns: read.turns,
      end: read.end,
      teamPreview: read.teamPreview,
      faints: read.faints.map(
        (faint): Faint => ({
          side: indexOf(faint.side) as 0 | 1,
          pokemon: faint.pokemon,
          turn: faint.turn,
        }),
      ),
    },
  } as Game;
  const gameSides = sides.map(
    (side) =>
      ({
        alt: side.player,
        team: teamOf(side.team),
        won: read.winner === side.side,
        player: { key: toId(side.player), name: side.player },
        game,
        details: detailsOf(side),
        rating: side.rating,
      }) as GameSide,
  ) as [GameSide, GameSide];
  gameSides[0].opponent = gameSides[1];
  gameSides[1].opponent = gameSides[0];
  game.sides = gameSides;
  const first = indexOf(asked[0].side);
  game.left = gameSides[first];
  game.right = gameSides[1 - first];

  const matchSide = (side: GameSide): MatchSide => ({
    player: side.player,
    alts: [side.alt],
    teams: side.team ? [side.team] : [],
    wins: side.won ? 1 : 0,
  });
  game.match = {
    key: replay.id,
    threadId: 0,
    thread: null,
    day: Math.floor(replay.time / 86_400),
    left: matchSide(game.left),
    right: matchSide(game.right),
    games: [game],
    formats: [game.format],
    decided: game.decided,
  } satisfies Match;

  return asked.map(({ side, searched }) => {
    const mine = gameSides[indexOf(side)];
    const scoutSide = sides[indexOf(side)];
    let result: Result = "none";
    if (mine.won) {
      result = "won";
    } else if (mine.opponent.won) {
      result = "lost";
    }
    return {
      replay,
      game,
      mine,
      side,
      searched,
      teamKey: canonicalTeamKey(format, read, scoutSide),
      result,
    };
  });
};

/** The log's view of the side a scouted Game is about. */
export const scoutSideOf = (scouted: ScoutedGame) =>
  scouted.replay.game.sides.find((side) => side.side === scouted.side)!;

// ---------------------------------------------------------------- Teams

/** The same Team in several Games: one Team of the Teams tab. */
export interface ScoutTeam extends TeamUse {
  key: string;
  games: ScoutedGame[];
}

/** Counts unique Teams in O(N) without merging sets, for live counters during streaming. */
export const countUniqueTeams = (games: ScoutedGame[]): number => {
  const keys = new Set<string>();
  for (const scouted of games) {
    if (scouted.mine.team !== null) {
      keys.add(scouted.teamKey);
    }
  }
  return keys.size;
};

/**
 * The Teams of the Games: the same six Pokémon in a Format are one Team, and in Games without Team
 * Preview the lead too. A Team shows everything any of its Games showed. Most Games first.
 */
export const teamsOf = (games: ScoutedGame[]): ScoutTeam[] => {
  const groups = new Map<string, ScoutedGame[]>();
  for (const scouted of games) {
    if (scouted.mine.team === null) {
      continue;
    }
    const group = groups.get(scouted.teamKey);
    if (group) {
      group.push(scouted);
    } else {
      groups.set(scouted.teamKey, [scouted]);
    }
  }
  const teams: ScoutTeam[] = [];
  for (const [key, members] of groups) {
    const merged = mergeTeams(
      members.map((scouted) => scoutSideOf(scouted).team),
    );
    teams.push({
      key,
      team: teamOf(merged)!,
      games: members,
      sides: members.map((scouted) => scouted.mine),
    });
  }
  return teams.sort(
    (a, b) =>
      b.games.length - a.games.length ||
      b.games[0].replay.time - a.games[0].replay.time,
  );
};

/** The species of the most-used Team without full set-merging, for Recent Search cards. */
export const topTeamPokemonOf = (games: ScoutedGame[]): string[] => {
  const counts = new Map<
    string,
    { count: number; latest: number; sample: ScoutedGame }
  >();
  for (const scouted of games) {
    if (scouted.mine.team === null) {
      continue;
    }
    const existing = counts.get(scouted.teamKey);
    if (existing) {
      existing.count++;
      if (scouted.replay.time > existing.latest) {
        existing.latest = scouted.replay.time;
        existing.sample = scouted;
      }
    } else {
      counts.set(scouted.teamKey, {
        count: 1,
        latest: scouted.replay.time,
        sample: scouted,
      });
    }
  }
  let best: { count: number; latest: number; sample: ScoutedGame } | null =
    null;
  for (const entry of counts.values()) {
    if (
      best === null ||
      entry.count > best.count ||
      (entry.count === best.count && entry.latest > best.latest)
    ) {
      best = entry;
    }
  }
  return best?.sample.mine.team?.pokemon.map((mon) => mon.name) ?? [];
};

// ---------------------------------------------------------------- what the profile shows

/** Counted entries, most first. */
export interface Count {
  key: string;
  games: number;
  won: number;
  /** Games with a winner. */
  decided: number;
}

export const countBy = (
  games: ScoutedGame[],
  keysOf: (scouted: ScoutedGame) => string[],
): Count[] => {
  const counts = new Map<string, Count>();
  for (const scouted of games) {
    for (const key of new Set(keysOf(scouted))) {
      let count = counts.get(key);
      if (!count) {
        count = { key, games: 0, won: 0, decided: 0 };
        counts.set(key, count);
      }
      count.games++;
      count.won += scouted.result === "won" ? 1 : 0;
      count.decided += scouted.result === "none" ? 0 : 1;
    }
  }
  return [...counts.values()].sort(
    (a, b) => b.games - a.games || a.key.localeCompare(b.key),
  );
};

export const formatsOf = (games: ScoutedGame[]) =>
  countBy(games, (scouted) => [scouted.game.format]);

export const opponentsOf = (games: ScoutedGame[]) =>
  countBy(games, (scouted) => [scouted.mine.opponent.alt]);

export const pokemonOf = (games: ScoutedGame[]) =>
  countBy(games, (scouted) =>
    (scouted.mine.team?.pokemon ?? []).map((mon) => mon.name),
  );

export const leadsOf = (games: ScoutedGame[]) =>
  countBy(games, (scouted) => {
    const leads = scouted.mine.details?.leads ?? [];
    return leads.length > 0 ? [leads.join(" + ")] : [];
  });

export const terasOf = (games: ScoutedGame[]) =>
  countBy(games, (scouted) => {
    const tera = scouted.mine.details?.tera;
    return tera ? [`${tera.pokemon}: ${tera.type}`] : [];
  });

export interface Summary {
  games: number;
  won: number;
  lost: number;
  /** Games that ended by a forfeit. */
  forfeits: number;
  averageTurns: number;
  /** The turn of the side's Terastallization on average, 0 without one. */
  teraTurn: number;
  first: number;
  last: number;
}

const average = (values: number[]) =>
  values.length > 0
    ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
    : 0;

/** Oldest replay upload time in Unix seconds, without spreading unbounded arrays onto the call stack. */
export const oldestTimeOf = (games: ScoutedGame[]): number => {
  let oldest = Number.POSITIVE_INFINITY;
  for (const scouted of games) {
    if (scouted.replay.time < oldest) {
      oldest = scouted.replay.time;
    }
  }
  return Number.isFinite(oldest) ? oldest : 0;
};

/** Whether a name was searched: only then do the Games have a side that won or lost. */
export const hasNames = (games: ScoutedGame[]) =>
  games.some((scouted) => scouted.searched !== null);

export const summaryOf = (games: ScoutedGame[]): Summary => {
  const byReplay = new Map<string, ScoutedGame[]>();
  for (const scouted of games) {
    const list = byReplay.get(scouted.replay.id);
    if (list) {
      list.push(scouted);
    } else {
      byReplay.set(scouted.replay.id, [scouted]);
    }
  }
  let won = 0;
  let lost = 0;
  let forfeits = 0;
  let first = Number.POSITIVE_INFINITY;
  let last = 0;
  const turns: number[] = [];
  const teraTurns: number[] = [];

  for (const entries of byReplay.values()) {
    const sample = entries[0];
    const time = sample.replay.time;
    if (time < first) {
      first = time;
    }
    if (time > last) {
      last = time;
    }
    if (sample.game.details?.end === "forfeit") {
      forfeits++;
    }
    const gameTurns = sample.game.details?.turns ?? 0;
    if (gameTurns > 0) {
      turns.push(gameTurns);
    }
    // Count won/lost only when exactly one searched side played this replay (not a head-to-head mirror)
    const named = entries.filter((entry) => entry.searched !== null);
    if (named.length === 1) {
      if (named[0].result === "won") {
        won++;
      } else if (named[0].result === "lost") {
        lost++;
      }
    }
    for (const entry of entries) {
      const tera = entry.mine.details?.tera;
      if (tera) {
        teraTurns.push(tera.turn);
      }
    }
  }

  return {
    games: byReplay.size,
    won,
    lost,
    forfeits,
    averageTurns: average(turns),
    teraTurn: average(teraTurns),
    first: Number.isFinite(first) ? first : 0,
    last,
  };
};

/** Whether Terastallization is allowed in a Format of the Games. */
export const hasTera = (games: ScoutedGame[]) =>
  games.some((scouted) => allowsTera(scouted.game.format));

export interface Month {
  /** "2026-03" */
  month: string;
  games: number;
  won: number;
  lost: number;
}

/** Games per month, oldest month first, with the months between them that have none. */
export const monthsOf = (games: ScoutedGame[]): Month[] => {
  const byReplay = new Map<string, ScoutedGame[]>();
  for (const scouted of games) {
    const list = byReplay.get(scouted.replay.id);
    if (list) {
      list.push(scouted);
    } else {
      byReplay.set(scouted.replay.id, [scouted]);
    }
  }
  const counts = new Map<string, Month>();
  for (const entries of byReplay.values()) {
    const key = monthOfTime(entries[0].replay.time);
    let entry = counts.get(key);
    if (!entry) {
      entry = { month: key, games: 0, won: 0, lost: 0 };
      counts.set(key, entry);
    }
    entry.games++;
    const named = entries.filter((item) => item.searched !== null);
    if (named.length === 1) {
      if (named[0].result === "won") {
        entry.won++;
      } else if (named[0].result === "lost") {
        entry.lost++;
      }
    }
  }
  const months = [...counts.keys()].sort();
  if (months.length === 0) {
    return [];
  }
  const result: Month[] = [];
  let [year, month] = months[0].split("-").map(Number);
  const last = months.at(-1)!;
  for (;;) {
    const key = `${year}-${String(month).padStart(2, "0")}`;
    result.push(counts.get(key) ?? { month: key, games: 0, won: 0, lost: 0 });
    if (key >= last) {
      return result;
    }
    month++;
    if (month > 12) {
      month = 1;
      year++;
    }
  }
};

export interface Core {
  pokemon: string[];
  /** Games of the Teams that hold it. */
  games: number;
  teams: number;
}

/** Three Pokémon that come back together in different Teams, in the most Teams first. */
export const coresOf = (teams: ScoutTeam[]): Core[] => {
  const found = new Map<string, Core>();
  for (const use of teams) {
    const names = [...new Set(use.team.pokemon.map((mon) => mon.name))].sort();
    if (names.length > 6) {
      continue;
    }
    for (let a = 0; a < names.length; a++) {
      for (let b = a + 1; b < names.length; b++) {
        for (let c = b + 1; c < names.length; c++) {
          const key = `${names[a]}|${names[b]}|${names[c]}`;
          let core = found.get(key);
          if (!core) {
            core = {
              pokemon: [names[a], names[b], names[c]],
              games: 0,
              teams: 0,
            };
            found.set(key, core);
          }
          core.games += use.games.length;
          core.teams++;
        }
      }
    }
  }
  return [...found.values()]
    .filter((core) => core.teams > 1)
    .sort((a, b) => b.teams - a.teams || b.games - a.games);
};
