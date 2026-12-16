import { mount } from "@vue/test-utils";
import type { Replay, Team } from "@/api";
import { ReplayFromJSON } from "@/api";
import ListRepresentation from "@/components/Representation/ListRepresentation.vue";
import CombosStatistics from "@/components/Statistics/CombosStatistics.vue";
import LeadStatistics from "@/components/Statistics/LeadStatistics.vue";
import { leadLabel, splitByLeads } from "./leadHelper";

const game = (id: string, winForTeam: boolean, leads?: string[]): Replay => ({
  id,
  winForTeam,
  winner: "someone",
  playerInfo: { playerName: "Alice", playerValue: "p2" },
  details: leads && {
    sides: [
      { side: "p1", leads: ["Gholdengo"] },
      { side: "p2", leads },
    ],
  },
});

/** Garchomp led two Games and won both, Urshifu-Rapid-Strike led one and lost it. */
const preview: Team = {
  format: "[Gen 9] OU",
  pokemon: [
    { name: "Garchomp", lead: true, moves: [] },
    {
      name: "Urshifu",
      formName: "Urshifu-Rapid-Strike",
      lead: true,
      moves: [],
    },
    { name: "Kingambit", lead: false, moves: [] },
  ],
  replays: [
    game("1", true, ["Garchomp"]),
    game("2", false, ["Urshifu-Rapid-Strike"]),
    game("3", true, ["Garchomp"]),
  ],
};

/** As the API answered before it sent the details: the lead is part of a Team without Team Preview. */
const oldGen: Team = {
  format: "[Gen 1] OU",
  pokemon: [
    { name: "Jynx", lead: true, moves: [] },
    { name: "Tauros", lead: false, moves: [] },
  ],
  replays: [game("4", true), game("5", false)],
};

const summary = (teams: Team[]) =>
  teams.map((team) => ({
    leads: team.pokemon?.filter((mon) => mon.lead).map((mon) => mon.name),
    games: team.replays?.map((replay) => replay.id),
  }));

/** The rows of a statistics table: name, uses, win rate. */
const rows = (text: string) =>
  text
    .split("\n")
    .map((line) => line.split("|").map((cell) => cell.trim()))
    .filter((cells) => /^\d+$/.test(cells[1] ?? ""))
    .map((cells) => [cells[2], cells[3], cells[5]]);

const combos = (showLeads: boolean) =>
  rows(
    mount(CombosStatistics, {
      props: { scoutingResult: null, teams: [preview], showLeads },
    }).vm.statistics,
  );

describe("leads of the Classic view", () => {
  it("splits a Team by who led which Game", () => {
    expect(summary(splitByLeads(preview))).toEqual([
      { leads: ["Garchomp"], games: ["1", "3"] },
      { leads: ["Urshifu"], games: ["2"] },
    ]);
  });

  it("keeps a Team whole when its replays have no details", () => {
    expect(summary(splitByLeads(oldGen))).toEqual([
      { leads: ["Jynx"], games: ["4", "5"] },
    ]);
  });

  it("marks one Pokémon per lead when the species is in the Team twice", () => {
    const team: Team = {
      pokemon: [{ name: "Heracross" }, { name: "Heracross" }],
      replays: [game("6", true, ["Heracross"])],
    };
    expect(splitByLeads(team)[0].pokemon?.map((mon) => mon.lead)).toEqual([
      true,
      false,
    ]);
  });

  it("counts a lead only in the Games it led", () => {
    const wrapper = mount(LeadStatistics, {
      props: { scoutingResult: null, teams: [preview, oldGen] },
    });
    expect(rows(wrapper.get("textarea").element.value)).toEqual([
      ["Garchomp", "2", "100.00%"],
      ["Jynx", "2", "50.00%"],
      ["Urshifu", "1", "0.00%"],
    ]);
  });

  it("counts combos with leads by the Games of each lead", () => {
    expect(combos(true)).toContainEqual([
      "(Lead) Garchomp / Kingambit",
      "2",
      "100.00%",
    ]);
    expect(combos(true)).toContainEqual([
      "(Lead) Urshifu / Garchomp",
      "1",
      "0.00%",
    ]);
    expect(combos(false)).toContainEqual([
      "Garchomp / Kingambit",
      "3",
      "66.67%",
    ]);
  });

  it("says in how many Games a Pokémon led", () => {
    expect(leadLabel(preview, 0)).toBe("Lead in 2 of 3 Games");
    expect(leadLabel(preview, 1)).toBe("Lead in 1 of 3 Games");
    expect(leadLabel(oldGen, 0)).toBe("Lead");
    const text = mount(ListRepresentation, {
      props: { scoutingResult: { teams: [preview] }, teams: [preview] },
    }).text();
    expect(text).toContain("Garchomp (Lead in 2 of 3 Games)");
    expect(text).not.toContain("Kingambit (Lead");
  });

  it("reads the details of the API's answer", () => {
    const replay = ReplayFromJSON({
      id: "1",
      details: { teamPreview: true, sides: [{ side: "p1", leads: ["Jynx"] }] },
    });
    expect(replay.details?.sides?.[0].leads).toEqual(["Jynx"]);
    expect(ReplayFromJSON({ id: "1", details: null }).details).toBeUndefined();
  });
});
