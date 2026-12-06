import {
  defaultScoutState,
  parseScoutState,
  readRecent,
  readViewChoice,
  recentLimit,
  rememberSearch,
  rememberViewChoice,
  searchLabel,
  toScoutQuery,
  type ScoutState,
} from "./search";

describe("the page in its URL", () => {
  it("gives back the state it was made from", () => {
    const state: ScoutState = {
      ...defaultScoutState(),
      search: {
        names: ["soulwind", "vk"],
        formats: ["gen9ou"],
        replays: ["gen9ou-2301234567"],
        since: "2026-01-01",
        until: "2026-06-30",
      },
      refine: {
        formats: ["gen9ou"],
        players: ["vk"],
        opponent: "starmaster",
        has: [
          [
            { kind: "pokemon", name: "Kingambit", exclude: false },
            {
              kind: "move",
              name: "Sucker Punch",
              on: "Kingambit",
              exclude: false,
            },
          ],
        ],
        against: [[{ kind: "pokemon", name: "Great Tusk", exclude: true }]],
        outcome: "lost",
        ended: "forfeit",
        rated: "rated",
      },
      tab: "teams",
      sort: "rating",
      reversed: true,
      teamsAs: "text",
      repeated: true,
      statsFormat: "gen9ou",
      statsTable: "tera-by-pokemon",
    };
    const query = toScoutQuery(state);
    expect(query).toMatchObject({
      name: "soulwind,vk",
      format: "gen9ou",
      has: "Kingambit,move:Sucker Punch@Kingambit",
      vs: "-Great Tusk",
      rated: "1",
    });
    expect(parseScoutState(query)).toEqual(state);
  });

  it("leaves the defaults out", () => {
    expect(toScoutQuery(defaultScoutState())).toEqual({});
    expect(parseScoutState({})).toEqual(defaultScoutState());
  });

  it("opens the search of a Classic view link", () => {
    const state = parseScoutState({
      name: ["fulllifegames", "fulllifegamer"],
      tier: ["gen9ou", "[Gen 9] UU"],
      opponent: "vk",
      replays: [
        "https://replay.pokemonshowdown.com/gen9ou-2301234567",
        "not a replay",
      ],
      minimum: "2025-01-01T00:00:00.000Z",
      maximum: "2025-12-31",
      grouped: "false",
    });
    expect(state.search).toEqual({
      names: ["fulllifegames", "fulllifegamer"],
      formats: ["gen9ou", "gen9uu"],
      replays: ["gen9ou-2301234567"],
      since: "2025-01-01",
      until: "2025-12-31",
    });
    expect(state.refine.opponent).toBe("vk");
    expect(state.tab).toBe("games");
  });

  it("opens an old link to the Teams' table as the list", () => {
    expect(parseScoutState({ tab: "teams", as: "table" }).teamsAs).toBe("list");
  });

  it("has no search without a name, a Format or a replay", () => {
    expect(parseScoutState({ from: "2025-01-01" }).search).toBeNull();
  });

  it("labels a search", () => {
    expect(
      searchLabel(
        {
          names: ["soulwind", "vk"],
          formats: ["gen9ou"],
          replays: ["x"],
          since: "",
          until: "",
        },
        (id) => id.toUpperCase(),
      ),
    ).toBe("soulwind + vk · GEN9OU · 1 replay");
  });
});

/** A search for one name. */
const search = (name: string) => ({
  names: [name],
  formats: [],
  replays: [],
  since: "",
  until: "",
});

describe("recent searches", () => {
  beforeEach(() => localStorage.clear());

  it("keeps the last ten, the newest first, each search once", () => {
    for (let index = 0; index < 12; index++) {
      rememberSearch({
        search: search(`p${index}`),
        at: index,
        games: 1,
        team: [],
      });
    }
    rememberSearch({
      search: search("p5"),
      at: 99,
      games: 3,
      team: ["Kingambit"],
    });
    const recent = readRecent();
    expect(recent).toHaveLength(recentLimit);
    expect(recent.map((entry) => entry.search.names[0])).toEqual([
      "p5",
      "p11",
      "p10",
      "p9",
      "p8",
      "p7",
      "p6",
      "p4",
      "p3",
      "p2",
    ]);
    expect(recent[0]).toMatchObject({ games: 3, team: ["Kingambit"] });
  });

  it("starts empty, also from a broken entry", () => {
    expect(readRecent()).toEqual([]);
    localStorage.setItem("scouter.recent", "{oops");
    expect(readRecent()).toEqual([]);
  });
});

describe("the choice between the Classic view and the new Scouter", () => {
  beforeEach(() => localStorage.clear());

  it("is the Classic view until the new one is chosen", () => {
    expect(readViewChoice()).toBe("classic");
    rememberViewChoice("new");
    expect(readViewChoice()).toBe("new");
    rememberViewChoice("classic");
    expect(readViewChoice()).toBe("classic");
  });
});
