import { emptyFilter } from "./filter";
import { buildTeam, type GameSide } from "./model";
import { search } from "./query";
import {
  carriersOf,
  comboConditions,
  comboTable,
  coverage,
  pokemonDetail,
  pokemonOfRow,
  tableKinds,
  rowFilterOf,
  tally,
  unclearSets,
  usageOverTime,
  vocabularyOf,
  type Row,
} from "./statistics";
import { decoded } from "./testData";

const sides = () => search(decoded(), emptyFilter()).sides;

const kind = (id: string) => tableKinds.find((entry) => entry.id === id)!;

const table = (id: string) =>
  tally(sides(), (team, side) => kind(id).keysOf(team, side));

const row = (rows: Row[], key: string) =>
  rows.find((entry) => entry.key === key);

describe("statistics of the Game details", () => {
  it("counts who terastallized into what, only in Games read for their details", () => {
    const tera = tally(
      sides().filter((side) => side.details),
      (team, side) => kind("tera-by-pokemon").keysOf(team, side),
    );
    // Game 1 of Week 1 is the one Game with details: two sides
    expect(tera.total).toBe(2);
    expect(tera.rows).toEqual([
      { key: "Kingambit: Dark", use: 1, wins: 1, decided: 1 },
    ]);
    expect(kind("tera-by-pokemon").conditions("Kingambit: Dark")).toEqual([
      { kind: "tera", name: "Dark", on: "Kingambit", exclude: false },
    ]);
    expect(pokemonOfRow(kind("tera-by-pokemon"), "Kingambit: Dark")).toEqual([
      "Kingambit",
    ]);
  });

  it("pairs each side's leads with the opponent's", () => {
    const pairs = table("lead-pairs");
    expect(pairs.rows.map((entry) => entry.key).sort()).toEqual([
      "Gholdengo vs Great Tusk",
      "Great Tusk vs Gholdengo",
    ]);
    expect(kind("lead-pairs").conditions("Great Tusk vs Gholdengo")).toEqual([
      { kind: "lead", name: "Great Tusk", exclude: false },
    ]);
    expect(
      kind("lead-pairs").againstConditions!("Great Tusk vs Gholdengo"),
    ).toEqual([{ kind: "lead", name: "Gholdengo", exclude: false }]);
  });
});

describe("statistics tables", () => {
  it("counts every Game a Team was brought to as one use", () => {
    const pokemon = table("pokemon");
    // 12 sides, one of them without a Team
    expect(pokemon.total).toBe(11);
    // Alice's Team in four Games, Carol's in two
    expect(row(pokemon.rows, "Kingambit")).toEqual({
      key: "Kingambit",
      use: 6,
      wins: 2,
      decided: 5,
    });
    expect(pokemon.rows[0].key).toBe("Kingambit");
    expect(row(pokemon.rows, "Zamazenta")!.use).toBe(1);
  });

  it("counts leads, items, moves and Tera types", () => {
    expect(table("leads").rows.map((entry) => entry.key)).toEqual([
      "Great Tusk",
      "Garchomp",
    ]);
    expect(row(table("items").rows, "Choice Scarf")!.use).toBe(4);
    expect(row(table("moves").rows, "Earthquake")!.use).toBe(6);
    expect(row(table("tera").rows, "Dark")!.use).toBe(4);
    expect(row(table("tera").rows, "Fairy")!.use).toBe(2);
  });

  it("counts items and moves by Pokémon, written as the Classic view writes them", () => {
    expect(
      row(table("items-by-pokemon").rows, "Kingambit: Leftovers")!.use,
    ).toBe(4);
    expect(
      row(table("moves-by-pokemon").rows, "Garchomp: Stealth Rock")!.use,
    ).toBe(2);
    expect(
      row(table("moves-by-pokemon").rows, "Great Tusk: Earthquake")!.use,
    ).toBe(4);
  });

  it("turns a row into what a Team must have", () => {
    expect(kind("pokemon").conditions("Kingambit")).toEqual([
      { kind: "pokemon", name: "Kingambit", exclude: false },
    ]);
    expect(kind("items-by-pokemon").conditions("Type: Null: Eviolite")).toEqual(
      [{ kind: "item", name: "Eviolite", on: "Type: Null", exclude: false }],
    );
    expect(kind("leads").conditions("Garchomp")[0].kind).toBe("lead");
    expect(
      pokemonOfRow(kind("moves-by-pokemon"), "Garchomp: Stealth Rock"),
    ).toEqual(["Garchomp"]);
    expect(pokemonOfRow(kind("items"), "Leftovers")).toEqual([]);
  });
});

describe("combos", () => {
  it("counts pairs by name", () => {
    const pairs = comboTable(sides(), 2, false);
    expect(row(pairs.rows, "Great Tusk / Kingambit")!.use).toBe(4);
    expect(row(pairs.rows, "Garchomp / Kingambit")!.use).toBe(2);
    expect(comboTable(sides(), 3, false).rows).toEqual([]);
  });

  it("marks leads and lists them first when asked to", () => {
    const pairs = comboTable(sides(), 2, true);
    expect(row(pairs.rows, "(Lead) Great Tusk / Kingambit")!.use).toBe(4);
    expect(row(pairs.rows, "(Lead) Garchomp / Kingambit")!.use).toBe(2);
    expect(comboConditions("(Lead) Garchomp / Kingambit")).toEqual([
      { kind: "lead", name: "Garchomp", exclude: false },
      { kind: "pokemon", name: "Kingambit", exclude: false },
    ]);
    expect(pokemonOfRow("combos", "(Lead) Garchomp / Kingambit")).toEqual([
      "Garchomp",
      "Kingambit",
    ]);
  });
});

/** Sides with one Team each, from "Pokémon: move, move"; the first `won` of them won. */
const sidesWith = (teams: string[][], won = 0) =>
  teams.map((team, index) => ({
    team: buildTeam(
      team.map((line) => {
        const [name, moves] = line.split(/: (?!.*: )/);
        return {
          name,
          item: null,
          ability: null,
          tera: null,
          moves: moves ? moves.split(", ") : [],
          lead: false,
          otherNames: [],
        };
      }),
    ),
    won: index < won,
    game: { decided: true },
    opponent: { team: null },
  })) as unknown as GameSide[];

const combinations = (from: GameSide[], size?: number) =>
  tally(from, (team, side) =>
    kind("move-combinations").keysOf(team, side, size),
  );

describe("move combinations", () => {
  it("counts the moves one Pokémon showed together, in any order", () => {
    const starmies = sidesWith(
      [
        ["Starmie: Thunderbolt, Blizzard", "Tauros: Body Slam"],
        ["Starmie: Blizzard, Recover, Thunderbolt"],
        ["Starmie: Psychic, Blizzard", "Alakazam: Recover, Thunderbolt"],
        ["Tauros: Body Slam, Blizzard"],
      ],
      1,
    );
    const pairs = combinations(starmies);
    expect(pairs.total).toBe(4);
    expect(pairs.rows[0]).toEqual({
      key: "Starmie: Blizzard + Thunderbolt",
      use: 2,
      wins: 1,
      decided: 2,
    });
    expect(row(pairs.rows, "Starmie: Blizzard + Psychic")!.use).toBe(1);
    // moves of two Pokémon are no combination, and one move alone is none either
    expect(row(pairs.rows, "Starmie: Recover + Thunderbolt")!.use).toBe(1);
    expect(row(pairs.rows, "Alakazam: Recover + Thunderbolt")!.use).toBe(1);
    expect(pairs.rows.some((entry) => entry.key.includes("Body Slam +"))).toBe(
      false,
    );
  });

  it("counts three moves together and whole Sets", () => {
    const sets = sidesWith([
      ["Starmie: Thunderbolt, Blizzard, Recover, Thunder Wave"],
      ["Starmie: Thunderbolt, Blizzard, Recover"],
    ]);
    expect(combinations(sets, 3).rows[0]).toMatchObject({
      key: "Starmie: Blizzard + Recover + Thunderbolt",
      use: 2,
    });
    expect(combinations(sets, 3).rows).toHaveLength(4);
    expect(combinations(sets, 4).rows.map((entry) => entry.key)).toEqual([
      "Starmie: Blizzard + Recover + Thunder Wave + Thunderbolt",
    ]);
  });

  it("leaves out a Pokémon whose merged Sets show more than four moves", () => {
    const merged = sidesWith([
      [
        "Starmie: Thunderbolt, Blizzard, Recover, Thunder Wave, Psychic",
        "Tauros: Body Slam, Blizzard",
      ],
      ["Starmie: Thunderbolt, Blizzard", "Chansey"],
    ]);
    const pairs = combinations(merged);
    expect(row(pairs.rows, "Starmie: Blizzard + Thunderbolt")!.use).toBe(1);
    expect(row(pairs.rows, "Starmie: Blizzard + Psychic")).toBeUndefined();
    expect(row(pairs.rows, "Tauros: Blizzard + Body Slam")!.use).toBe(1);
    expect(unclearSets(merged)).toEqual({ unclear: 1, total: 4 });

    // one Pokémon's shares are taken of the uses that can be read
    const detail = pokemonDetail("Starmie", merged);
    expect(detail.use).toBe(2);
    expect(detail.moveCombinations.total).toBe(1);
    expect(detail.moveCombinations.rows).toEqual([
      { key: "Blizzard + Thunderbolt", use: 1, wins: 0, decided: 1 },
    ]);
  });

  it("turns a row into the moves one Pokémon must have", () => {
    expect(
      kind("move-combinations").conditions("Type: Null: Rest + Sleep Talk"),
    ).toEqual([
      { kind: "move", name: "Rest", on: "Type: Null", exclude: false },
      { kind: "move", name: "Sleep Talk", on: "Type: Null", exclude: false },
    ]);
    expect(
      pokemonOfRow(kind("move-combinations"), "Starmie: Blizzard + Psychic"),
    ).toEqual(["Starmie"]);
  });
});

const matches = (wanted: string, key: string) => rowFilterOf(wanted)(key);

describe("the filter for rows", () => {
  it("finds rows with every word, in any order", () => {
    const key = "Starmie: Blizzard + Thunderbolt";
    expect(matches("", key)).toBe(true);
    expect(matches("starmie", key)).toBe(true);
    expect(matches("Starmie Thunderbolt", key)).toBe(true);
    expect(matches("thunderbolt + blizzard", key)).toBe(true);
    expect(matches("starmie psychic", key)).toBe(false);
    expect(matches("great tusk", "Great Tusk / Kingambit")).toBe(true);
    expect(matches("kingambit great tusk", "Great Tusk / Kingambit")).toBe(
      true,
    );
    expect(matches("ho-oh", "Ho-Oh / Lugia")).toBe(true);
  });
});

describe("one Pokémon", () => {
  it("shows its Sets, teammates and how it did against the other side", () => {
    const detail = pokemonDetail("Kingambit", sides());
    expect([detail.use, detail.wins, detail.decided]).toEqual([6, 2, 5]);
    expect(detail.items.rows).toEqual([
      { key: "Leftovers", use: 4, wins: 1, decided: 3 },
    ]);
    expect(detail.teras.rows.map((entry) => entry.key)).toEqual([
      "Dark",
      "Fairy",
    ]);
    expect(detail.teammates.rows.map((entry) => entry.key)).toEqual([
      "Great Tusk",
      "Garchomp",
    ]);
    // against Gholdengo: Alice's Games 1, 2 and 6 and Carol's Game 4
    expect(row(detail.opponents.rows, "Gholdengo")).toEqual({
      key: "Gholdengo",
      use: 4,
      wins: 1,
      decided: 3,
    });
  });
});

describe("usage over time", () => {
  it("gives the share per month for each line", () => {
    const timeline = usageOverTime(
      sides(),
      [
        { kind: "pokemon", name: "Kingambit", exclude: false },
        { kind: "pokemon", name: "Gholdengo", exclude: false },
      ],
      (condition) => condition.name,
      2,
    );
    expect(timeline.months).toEqual(["2023-02", "2024-10"]);
    expect(timeline.totals).toEqual([2, 9]);
    expect(timeline.lines[0]).toEqual({
      label: "Kingambit",
      shares: [0.5, 5 / 9],
    });
    expect(timeline.lines[1].shares).toEqual([0.5, 4 / 9]);
  });

  it("leaves out months with too few Teams", () => {
    const timeline = usageOverTime(sides(), [], () => "", 5);
    expect(timeline.months).toEqual(["2024-10"]);
  });
});

describe("what a search covers", () => {
  it("counts Games, Matches, Tournaments and Players", () => {
    expect(coverage(sides())).toEqual({
      games: 6,
      matches: 4,
      tournaments: 2,
      players: 3,
      firstDay: 19_400,
      lastDay: 20_007,
    });
    expect(coverage([]).firstDay).toBe(-1);
  });

  it("collects what can be searched for", () => {
    const vocabulary = vocabularyOf(sides());
    expect(vocabulary.pokemon.get("Kingambit")).toBe(6);
    expect(vocabulary.move.get("Stealth Rock")).toBe(2);
    expect(vocabulary.lead.get("Garchomp")).toBe(2);
    expect(vocabulary.tera.get("Dark")).toBe(4);
    expect(vocabulary.ability.get("Supreme Overlord")).toBe(4);
  });

  it("collects what a Pokémon carried, for the Pokémon asked about", () => {
    const [garchomp, kingambit, ...others] = carriersOf(sides(), [
      "garchomp",
      "Kingambit",
      "Zapdos",
      "Garchomp",
    ]);
    expect(others).toEqual([]);
    expect(garchomp.name).toBe("Garchomp");
    expect([...garchomp.carried.move]).toEqual([
      ["Earthquake", 2],
      ["Stealth Rock", 2],
    ]);
    expect(garchomp.carried.item.size).toBe(0);
    // Alice's Kingambit in four Games, Carol's in two
    expect(kingambit.carried.move.get("Sucker Punch")).toBe(6);
    expect(kingambit.carried.item.get("Leftovers")).toBe(4);
    expect(kingambit.carried.ability.get("Supreme Overlord")).toBe(4);
    expect([...kingambit.carried.tera]).toEqual([
      ["Dark", 4],
      ["Fairy", 2],
    ]);
  });
});
