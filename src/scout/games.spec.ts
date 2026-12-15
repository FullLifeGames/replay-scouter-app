import {
  coresOf,
  hasNames,
  hasTera,
  formatsOf,
  leadsOf,
  monthsOf,
  opponentsOf,
  scoutedGames,
  summaryOf,
  teamsOf,
  terasOf,
  type ScoutTeam,
} from "./games";
import { readFixture } from "./testData";

const day = 86_400;

/** A Team of these Pokémon, brought to this many Games. */
const team = (names: string[], games: number) =>
  ({
    key: names.join(","),
    team: { pokemon: names.map((name) => ({ name })) },
    games: Array.from({ length: games }),
  }) as unknown as ScoutTeam;

describe("a read replay as a Game of the Tournament model", () => {
  it("is about the side of the searched name, with both Teams and the details", () => {
    const [scouted] = scoutedGames(readFixture("gen9ou-2661677128"), [
      "hylyght",
    ]);
    const { game, mine } = scouted;
    expect(scouted.side).toBe("p2");
    expect(scouted.searched).toBe("hylyght");
    expect(scouted.result).toBe("lost");
    expect(game.left).toBe(mine);
    expect(mine.alt).toBe("hylyght");
    expect(mine.opponent.alt).toBe("Histriman");
    expect(mine.opponent.won).toBe(true);
    expect(game.format).toBe("gen9ou");
    expect(game.rating).toBe(1311);
    expect(mine.rating).toBe(1248);
    expect(game.details).toEqual({
      turns: 6,
      end: "forfeit",
      teamPreview: true,
      faints: [],
    });
    expect(mine.details?.leads).toEqual(["Garchomp"]);
    expect(mine.details?.brought).toEqual([
      "Alomomola",
      "Garchomp",
      "Toedscruel",
    ]);
    // the lead first, then as the Team Preview listed them
    expect(mine.team?.pokemon.map((mon) => mon.name)).toEqual([
      "Garchomp",
      "Zamazenta",
      "Kingambit",
      "Alomomola",
      "Oricorio-Pom-Pom",
      "Toedscruel",
    ]);
    expect(mine.team?.tokens.has("lead:garchomp")).toBe(true);
    expect(game.match.thread).toBeNull();
    expect(game.match.day).toBe(Math.floor(1_790_000_000 / day));
  });

  it("is about both sides when the search names nobody", () => {
    const sides = scoutedGames(readFixture("gen9ou-2661677128"), []);
    expect(sides.map((scouted) => [scouted.side, scouted.result])).toEqual([
      ["p1", "won"],
      ["p2", "lost"],
    ]);
    expect(sides[0].game).toBe(sides[1].game);
    expect(sides[0].searched).toBeNull();
  });

  it("leaves out a searched replay without the name, but not a pasted one", () => {
    const replay = readFixture("gen9ou-2661677128");
    expect(scoutedGames(replay, ["soulwind"])).toEqual([]);
    expect(scoutedGames(replay, ["soulwind"], true)).toHaveLength(2);
  });

  it("finds a name with a typo or another spelling", () => {
    const [scouted] = scoutedGames(readFixture("smogtours-gen4ou-973490"), [
      "Star Master",
    ]);
    expect(scouted.mine.alt).toBe("starmaster");
    expect(scouted.result).toBe("won");
  });

  it("keeps who terastallized into what and when", () => {
    const [scouted] = scoutedGames(readFixture("gen9vgc2026regf-2527416362"), [
      "neebieplayersea",
    ]);
    expect(scouted.mine.details?.tera).toEqual({
      pokemon: "Urshifu-Rapid-Strike",
      type: "Water",
      turn: 1,
    });
    expect(scouted.game.details?.faints.map((faint) => faint.side)).toEqual([
      0, 0, 0,
    ]);
  });
});

describe("Teams", () => {
  it("are the same six in a Format, with what all their Games showed", () => {
    const games = [
      ...scoutedGames(readFixture("gen9ou-2661677128", "a", 3 * day), [
        "Histriman",
      ]),
      ...scoutedGames(readFixture("gen9ou-2661677128", "b", 2 * day), [
        "Histriman",
      ]),
      ...scoutedGames(readFixture("smogtours-gen4ou-973490", "c", day), [
        "starmaster",
      ]),
    ];
    const teams = teamsOf(games);
    expect(
      teams.map((use) => use.games.map((scouted) => scouted.game.id)),
    ).toEqual([["a", "b"], ["c"]]);
    expect(teams[0].sides).toEqual(
      games.slice(0, 2).map((scouted) => scouted.mine),
    );
    expect(teams[0].team.pokemon[0].name).toBe("Grimmsnarl");
    // without Team Preview the lead is part of the key
    expect(teams[1].key.split("|")).toEqual([
      "gen4ou",
      "Heatran,Roserade,Rotom-Wash,Swampert",
      "Roserade",
    ]);
    expect(teams[0].key.split("|")[2]).toBe("");
  });

  it("come back as cores when three Pokémon recur in different Teams", () => {
    const cores = coresOf([
      team(["A", "B", "C", "D", "E", "F"], 3),
      team(["A", "B", "C", "X", "Y", "Z"], 1),
      team(["Q", "R", "S", "T", "U", "V"], 5),
    ]);
    expect(cores).toEqual([{ pokemon: ["A", "B", "C"], games: 4, teams: 2 }]);
  });
});

describe("the profile", () => {
  const games = [
    ...scoutedGames(readFixture("gen9ou-2661677128", "a", 40 * day), [
      "Histriman",
    ]),
    ...scoutedGames(readFixture("gen9vgc2026regf-2527416362", "b", 100 * day), [
      "3-0boyzSH33SH",
    ]),
  ];

  it("sums up the Games", () => {
    expect(summaryOf(games)).toEqual({
      games: 2,
      won: 1,
      lost: 1,
      forfeits: 2,
      averageTurns: 6,
      teraTurn: 2,
      first: 40 * day,
      last: 100 * day,
    });
  });

  it("counts Formats, opponents, leads and Tera", () => {
    expect(formatsOf(games).map((row) => row.key)).toEqual([
      "gen9ou",
      "gen9vgc2026regf",
    ]);
    expect(opponentsOf(games).map((row) => [row.key, row.won])).toEqual([
      ["hylyght", 1],
      ["neebieplayersea", 0],
    ]);
    expect(leadsOf(games).map((row) => row.key)).toEqual([
      "Cresselia + Urshifu-Rapid-Strike",
      "Grimmsnarl",
    ]);
    expect(terasOf(games)).toEqual([
      { key: "Cresselia: Steel", games: 1, won: 0, decided: 1 },
    ]);
  });

  it("counts Games per month, the empty months between included", () => {
    const months = monthsOf(games);
    expect(months.map(({ month, games }) => [month, games])).toEqual([
      ["1970-02", 1],
      ["1970-03", 0],
      ["1970-04", 1],
    ]);
    // Histriman won the Gen 9 OU Game
    expect(months[0]).toMatchObject({ won: 1, lost: 0 });
  });

  it("counts a replay once in a search without names, and no side as won", () => {
    const both = scoutedGames(
      readFixture("gen9ou-2661677128", "c", 40 * day),
      [],
    );
    expect(both).toHaveLength(2);
    expect(hasNames(both)).toBe(false);
    expect(summaryOf(both)).toMatchObject({ games: 1, won: 0, lost: 0 });
    expect(monthsOf(both)).toEqual([
      { month: "1970-02", games: 1, won: 0, lost: 0 },
    ]);
  });

  it("does not double-count wins and losses on head-to-head mirrors between two searched players", () => {
    const mirror = scoutedGames(
      readFixture("gen9ou-2661677128", "m", 40 * day),
      ["Histriman", "hylyght"],
    );
    expect(mirror).toHaveLength(2);
    expect(summaryOf(mirror)).toMatchObject({ games: 1, won: 0, lost: 0 });
    expect(monthsOf(mirror)).toEqual([
      { month: "1970-02", games: 1, won: 0, lost: 0 },
    ]);
  });

  it("knows whether the Games' Formats have Tera", () => {
    expect(hasTera(games)).toBe(true);
    expect(
      hasTera(scoutedGames(readFixture("smogtours-gen4ou-973490"), [])),
    ).toBe(false);
  });
});
