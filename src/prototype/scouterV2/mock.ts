// PROTOTYPE (branch prototype/scouter-v2-mockups, never merged): the data and state behind the
// Replay Scouter v2 mockups. Games come from a throwaway reader of real replays (soulwind, starmaster),
// mapped onto the Tournament Teams model so its components render them.
import soulwindText from "./data/soulwind.json?raw";
import starmasterText from "./data/starmaster.json?raw";
import {
  buildTeam,
  toId,
  type Game,
  type GameSide,
  type Match,
  type Pokemon,
  type Team,
} from "@/tournament/model";

export interface RawMon {
  species: string;
  item: string | null;
  ability: string | null;
  tera: string | null;
  moves: string[];
}
export interface RawSide {
  name: string;
  team: RawMon[];
  leads: string[];
  tera: { species: string; type: string; turn: number } | null;
}
export interface RawGame {
  id: string;
  format: string;
  formatid: string;
  uploadtime: number;
  rating: number | null;
  gametype: string;
  preview: boolean;
  turns: number;
  end: "faint" | "forfeit" | "timer" | "tie";
  winner: string | null;
  sides: RawSide[];
  faints: { side: string; species: string; turn: number }[];
}

/** A scouted Game, seen from the searched player's side. */
export interface ScoutGame {
  raw: RawGame;
  game: Game;
  mine: GameSide;
  theirs: GameSide;
  mineRaw: RawSide;
  theirsRaw: RawSide;
  result: "won" | "lost" | "tie";
}

export const formatNames = new Map<string, string>();

const toPokemon = (side: RawSide): Pokemon[] =>
  side.team.map((mon) => ({
    name: mon.species,
    item: mon.item,
    ability: mon.ability,
    tera: mon.tera,
    moves: mon.moves,
    lead: side.leads.includes(mon.species),
    otherNames: [],
  }));

const toScoutGames = (raws: RawGame[], player: string): ScoutGame[] =>
  raws.flatMap((raw) => {
    formatNames.set(raw.formatid, raw.format);
    const index = raw.sides.findIndex((side) => toId(side.name).includes(player));
    if (index < 0 || raw.sides.length < 2) {
      return [];
    }
    const day = Math.floor(raw.uploadtime / 86_400);
    const game = {
      id: raw.id,
      format: raw.formatid,
      time: raw.uploadtime,
      decided: raw.winner !== null,
      attributed: true,
      views: 0,
      rating: raw.rating ?? 0,
    } as unknown as Game;
    const sides = raw.sides.slice(0, 2).map(
      (side) =>
        ({
          alt: side.name,
          team: side.team.length > 0 ? buildTeam(toPokemon(side)) : null,
          won: raw.winner !== null && toId(raw.winner) === toId(side.name),
          player: { key: toId(side.name), name: side.name },
          game,
        }) as unknown as GameSide,
    ) as [GameSide, GameSide];
    sides[0].opponent = sides[1];
    sides[1].opponent = sides[0];
    game.sides = sides;
    game.left = sides[index];
    game.right = sides[1 - index];
    game.match = {
      key: raw.id,
      threadId: 0,
      thread: null,
      day,
      games: [game],
      formats: [raw.formatid],
    } as unknown as Match;
    const mine = sides[index];
    return [
      {
        raw,
        game,
        mine,
        theirs: mine.opponent,
        mineRaw: raw.sides[index],
        theirsRaw: raw.sides[1 - index],
        result: raw.winner === null ? "tie" : mine.won ? "won" : "lost",
      },
    ];
  });

export const scouted: Record<string, ScoutGame[]> = {
  soulwind: toScoutGames(JSON.parse(soulwindText) as RawGame[], "soulwind"),
  starmaster: toScoutGames(JSON.parse(starmasterText) as RawGame[], "starmaster"),
};

export const formatName = (id: string) => formatNames.get(id) ?? id;
export const shortFormat = (id: string) => formatName(id).replace(/^\[Gen (\d+)\] /, "Gen $1 ");

export const dateOf = (time: number) =>
  new Date(time * 1000).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export const percent = (part: number, whole: number) =>
  whole > 0 ? `${Math.round((part / whole) * 100)}%` : "–";

export const endLabel: Record<RawGame["end"], string> = {
  faint: "all fainted",
  forfeit: "forfeit",
  timer: "timer",
  tie: "tie",
};

// ---------------------------------------------------------------- Teams

export interface TeamUse {
  key: string;
  team: Team;
  games: ScoutGame[];
  won: number;
  lost: number;
  leads: [string, number][];
  teras: [string, number][];
  formats: string[];
  /** The lead is part of this Team: its Games had no Team Preview. */
  byLead: boolean;
}

const counted = (values: string[]) =>
  [...values.reduce((map, value) => map.set(value, (map.get(value) ?? 0) + 1), new Map<string, number>())].sort(
    (a, b) => b[1] - a[1],
  );

const join = (values: (string | null)[]) => {
  const seen = [...new Set(values.filter((value): value is string => !!value))];
  return seen.length > 0 ? seen.join(" | ") : null;
};

/** Teams of the searched player: the same six Pokémon are one Team; without Team Preview, the lead too. */
export const teamsOf = (games: ScoutGame[]): TeamUse[] => {
  const groups = new Map<string, ScoutGame[]>();
  for (const game of games) {
    const species = game.mineRaw.team.map((mon) => mon.species).sort();
    if (species.length === 0) {
      continue;
    }
    const byLead = !game.raw.preview;
    const key = `${game.raw.formatid}:${species.join("/")}${byLead ? `@${game.mineRaw.leads.join("+")}` : ""}`;
    groups.set(key, [...(groups.get(key) ?? []), game]);
  }
  return [...groups].map(([key, members]) => {
    const names = [...new Set(members.flatMap((game) => game.mineRaw.team.map((mon) => mon.species)))];
    const pokemon: Pokemon[] = names.map((name) => {
      const sets = members.flatMap((game) => game.mineRaw.team.filter((mon) => mon.species === name));
      return {
        name,
        item: join(sets.map((set) => set.item)),
        ability: join(sets.map((set) => set.ability)),
        tera: join(sets.map((set) => set.tera)),
        moves: [...new Set(sets.flatMap((set) => set.moves))],
        lead: members.some((game) => game.mineRaw.leads.includes(name)),
        otherNames: [],
      };
    });
    pokemon.sort((a, b) => Number(b.lead) - Number(a.lead));
    return {
      key,
      team: buildTeam(pokemon),
      games: members,
      won: members.filter((game) => game.result === "won").length,
      lost: members.filter((game) => game.result === "lost").length,
      leads: counted(members.map((game) => game.mineRaw.leads.join(" + ")).filter(Boolean)),
      teras: counted(
        members.flatMap((game) => (game.mineRaw.tera ? [`${game.mineRaw.tera.species} → ${game.mineRaw.tera.type}`] : [])),
      ),
      formats: [...new Set(members.map((game) => game.raw.formatid))],
      byLead: !members[0].raw.preview,
    };
  }).sort((a, b) => b.games.length - a.games.length || b.games[0].raw.uploadtime - a.games[0].raw.uploadtime);
};

// ---------------------------------------------------------------- statistics beyond the Tournament Teams tables

export interface Row {
  key: string;
  icon?: string;
  games: number;
  won: number;
  extra?: string;
}

const rowsOf = (entries: { key: string; icon?: string; won: boolean; extra?: string }[]): Row[] => {
  const rows = new Map<string, Row>();
  for (const entry of entries) {
    const row = rows.get(entry.key) ?? { key: entry.key, icon: entry.icon, games: 0, won: 0, extra: entry.extra };
    row.games++;
    row.won += entry.won ? 1 : 0;
    rows.set(entry.key, row);
  }
  return [...rows.values()].sort((a, b) => b.games - a.games);
};

export const pokemonWinRates = (games: ScoutGame[]) =>
  rowsOf(
    games.flatMap((game) =>
      game.mineRaw.team.map((mon) => ({ key: mon.species, icon: mon.species, won: game.result === "won" })),
    ),
  );

export const teraUsage = (games: ScoutGame[]) =>
  rowsOf(
    games.flatMap((game) =>
      game.mineRaw.tera
        ? [{ key: `${game.mineRaw.tera.species} → ${game.mineRaw.tera.type}`, icon: game.mineRaw.tera.species, won: game.result === "won" }]
        : [],
    ),
  );

export const teraTypes = (games: ScoutGame[]) =>
  rowsOf(
    games.flatMap((game) =>
      game.mineRaw.tera ? [{ key: game.mineRaw.tera.type, won: game.result === "won" }] : [],
    ),
  );

export const leadPairings = (games: ScoutGame[]) =>
  rowsOf(
    games.flatMap((game) =>
      game.mineRaw.leads.length > 0 && game.theirsRaw.leads.length > 0
        ? [
            {
              key: `${game.mineRaw.leads.join(" + ")} vs ${game.theirsRaw.leads.join(" + ")}`,
              icon: game.mineRaw.leads[0],
              won: game.result === "won",
            },
          ]
        : [],
    ),
  );

export const opponents = (games: ScoutGame[]) =>
  rowsOf(games.map((game) => ({ key: game.theirs.alt, won: game.result === "won" })));

export const formatsOf = (games: ScoutGame[]) =>
  rowsOf(games.map((game) => ({ key: game.raw.formatid, won: game.result === "won" })));

export const summaryOf = (games: ScoutGame[]) => {
  const won = games.filter((game) => game.result === "won").length;
  const ended = (end: RawGame["end"]) => games.filter((game) => game.raw.end === end).length;
  const turns = games.map((game) => game.raw.turns).filter((turn) => turn > 0);
  const tera = games.filter((game) => game.mineRaw.tera);
  return {
    games: games.length,
    won,
    lost: games.filter((game) => game.result === "lost").length,
    forfeits: ended("forfeit"),
    timers: ended("timer"),
    averageTurns: turns.length > 0 ? Math.round(turns.reduce((a, b) => a + b, 0) / turns.length) : 0,
    teraTurn:
      tera.length > 0
        ? Math.round(tera.reduce((sum, game) => sum + (game.mineRaw.tera?.turn ?? 0), 0) / tera.length)
        : 0,
    first: games.length > 0 ? Math.min(...games.map((game) => game.raw.uploadtime)) : 0,
    last: games.length > 0 ? Math.max(...games.map((game) => game.raw.uploadtime)) : 0,
  };
};

export const monthsOf = (games: ScoutGame[]) => {
  const months = new Map<string, number>();
  for (const game of games) {
    const date = new Date(game.raw.uploadtime * 1000);
    const month = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    months.set(month, (months.get(month) ?? 0) + 1);
  }
  return [...months].sort((a, b) => a[0].localeCompare(b[0]));
};
