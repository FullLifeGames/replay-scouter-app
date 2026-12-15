import {
  defaultScoutState,
  emptySearch,
  formatFits,
  isLinkableReplay,
  isLocalReplay,
  linkableSearch,
  opponentFits,
  parseScoutState,
  readRecent,
  readViewChoice,
  recentLimit,
  rememberSearch,
  rememberViewChoice,
  removeRecentSearch,
  sameSearch,
  searchLabel,
  toClassicQuery,
  toScoutQuery,
  toggledFormat,
  withOpponent,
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
      depth: "all",
      refine: {
        text: "kingambit vs tusk",
        formats: ["gen9ou"],
        players: ["vk"],
        opponents: ["starmaster", "-FLG"],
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
        source: "smogtours",
        minRating: 1600,
        month: "2026-05",
      },
      tab: "games",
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
      q: "kingambit vs tusk",
      has: "Kingambit,move:Sucker Punch@Kingambit",
      vs: "-Great Tusk",
      opp: "starmaster,-FLG",
      rated: "1",
      src: "smogtours",
      minr: "1600",
      mo: "2026-05",
      tab: "games",
      pages: "all",
    });
    expect(parseScoutState(query)).toEqual(state);
  });

  it("reads a search as deep as its link says", () => {
    expect(parseScoutState({ name: "vk", pages: "3" }).depth).toBe(3);
    expect(parseScoutState({ name: "vk", pages: "all" }).depth).toBe("all");
    expect(parseScoutState({ name: "vk", pages: "x" }).depth).toBe(1);
    expect(parseScoutState({ name: "vk", pages: "0" }).depth).toBe(1);
    expect(
      toScoutQuery({ ...defaultScoutState(), depth: 2 }),
    ).not.toHaveProperty("pages");
  });

  it("leaves the defaults out and defaults to Teams", () => {
    expect(defaultScoutState().tab).toBe("teams");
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
        "https://psim.us/r/gen9ou-2301234568",
        "not a replay",
      ],
      minimum: "2025-01-01T00:00:00.000Z",
      maximum: "2025-12-31",
      grouped: "false",
    });
    expect(state.search).toEqual({
      names: ["fulllifegames", "fulllifegamer"],
      formats: ["gen9ou", "gen9uu"],
      replays: ["gen9ou-2301234567", "gen9ou-2301234568"],
      since: "2025-01-01",
      until: "2025-12-31",
    });
    expect(state.refine.opponents).toEqual(["vk"]);
    expect(state.tab).toBe("games");
  });

  it("preserves the search when switching back to Classic view", () => {
    expect(
      toClassicQuery(
        {
          names: ["soulwind"],
          formats: ["gen9ou"],
          replays: ["gen9ou-12345"],
          since: "2026-01-01",
          until: "2026-02-01",
        },
        { ...defaultScoutState().refine, opponents: ["vk", "-FLG"] },
      ),
    ).toEqual({
      name: "soulwind",
      tier: "gen9ou",
      replays: "https://replay.pokemonshowdown.com/gen9ou-12345",
      minimum: "2026-01-01",
      maximum: "2026-02-01",
      opponent: "vk",
    });
  });

  it("passes only the opponents to keep to the Classic view, which cannot leave one out", () => {
    const search = { ...emptySearch(), names: ["soulwind"] };
    expect(
      toClassicQuery(search, {
        ...defaultScoutState().refine,
        opponents: ["vk", "starmaster", "-FLG"],
      }).opponent,
    ).toEqual(["vk", "starmaster"]);
    expect(
      toClassicQuery(search, {
        ...defaultScoutState().refine,
        opponents: ["-FLG"],
      }),
    ).not.toHaveProperty("opponent");
  });

  it("compares searches independently of chip ordering", () => {
    expect(
      sameSearch(
        {
          names: ["Soul Wind", "vk"],
          formats: ["gen9ou", "gen8ou"],
          replays: [],
          since: "",
          until: "",
        },
        {
          names: ["vk", "soulwind"],
          formats: ["gen8ou", "gen9ou"],
          replays: [],
          since: "",
          until: "",
        },
      ),
    ).toBe(true);
  });

  it("opens an old link to the Teams' table as the list", () => {
    expect(parseScoutState({ tab: "teams", as: "table" }).teamsAs).toBe("list");
  });

  it("has no search without a name, a Format or a replay", () => {
    expect(parseScoutState({ from: "2025-01-01" }).search).toBeNull();
  });

  it("never treats uploaded local replay ids or offline sessions as linkable", () => {
    expect(isLocalReplay("local-12345")).toBe(true);
    expect(isLinkableReplay("local-12345")).toBe(false);
    expect(isLinkableReplay("gen9ou-2661677128")).toBe(true);
    expect(
      linkableSearch({
        names: ["Alice"],
        formats: [],
        replays: ["local-12345"],
        since: "",
        until: "",
      }),
    ).toBeNull();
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

describe("the opponents of the loaded Games", () => {
  it("keeps the Games against the named opponents and leaves out the ones with a minus", () => {
    expect(opponentFits([], "FLG")).toBe(true);
    expect(opponentFits(["-FLG"], "FLG")).toBe(false);
    expect(opponentFits(["-FLG"], "Starmaster")).toBe(true);
    expect(opponentFits(["vk", "Starmaster"], "star master")).toBe(true);
    expect(opponentFits(["vk", "Starmaster"], "FLG")).toBe(false);
    expect(opponentFits(["vk", "-vk2"], "vk2")).toBe(false);
  });

  it("matches a part of the name, like the quick filter's 'vs'", () => {
    expect(opponentFits(["star"], "Starmaster")).toBe(true);
    expect(opponentFits(["- star"], "Starmaster")).toBe(false);
  });

  it("adds an opponent once, and the newest choice to keep or leave out wins", () => {
    expect(withOpponent([], "FLG", true)).toEqual(["-FLG"]);
    expect(withOpponent(["vk", "-FLG"], "f l g", false)).toEqual([
      "vk",
      "f l g",
    ]);
    expect(withOpponent(["vk"], "VK", false)).toEqual(["VK"]);
    expect(withOpponent(["vk"], "  ", true)).toEqual(["vk"]);
  });

  it("reads a Classic view link with several opponents", () => {
    expect(
      parseScoutState({ name: "soulwind", opponent: ["vk", "starmaster"] })
        .refine.opponents,
    ).toEqual(["vk", "starmaster"]);
  });
});

describe("the Formats of the loaded Games", () => {
  it("keeps only the chosen Formats and leaves out the ones with a minus", () => {
    expect(formatFits([], "gen9ou")).toBe(true);
    expect(formatFits(["gen9ou"], "gen9ou")).toBe(true);
    expect(formatFits(["gen9ou"], "gen9uu")).toBe(false);
    expect(formatFits(["-gen9ou"], "gen9ou")).toBe(false);
    expect(formatFits(["-gen9ou"], "gen9uu")).toBe(true);
  });

  it("toggles a Format: a click keeps it or lets it go, Ctrl+click leaves it out or lets it go", () => {
    expect(toggledFormat([], "gen9ou", false)).toEqual(["gen9ou"]);
    expect(toggledFormat(["gen9ou"], "gen9ou", false)).toEqual([]);
    expect(toggledFormat(["gen9ou"], "gen9ou", true)).toEqual(["-gen9ou"]);
    expect(toggledFormat(["-gen9ou"], "gen9ou", true)).toEqual([]);
    expect(toggledFormat(["-gen9ou", "gen9uu"], "gen9ou", false)).toEqual([
      "gen9uu",
      "gen9ou",
    ]);
  });

  it("keeps the minus of a left-out Format in the URL", () => {
    expect(
      parseScoutState({ name: "soulwind", in: "-gen9ou,[Gen 9] UU" }).refine
        .formats,
    ).toEqual(["-gen9ou", "gen9uu"]);
  });
});

describe("recent searches", () => {
  beforeEach(() => localStorage.clear());

  it("keeps the last ten, the newest first, each search once, and supports removing one", () => {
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

    removeRecentSearch(search("p5"));
    expect(readRecent().map((entry) => entry.search.names[0])).not.toContain(
      "p5",
    );
  });

  it("starts empty, also from a broken entry", () => {
    expect(readRecent()).toEqual([]);
    localStorage.setItem("scouter.recent", "{oops");
    expect(readRecent()).toEqual([]);
  });
});

describe("the choice between the Classic view and the new Scouter", () => {
  beforeEach(() => localStorage.clear());

  it("defaults to the new Scouter unless the Classic view is chosen", () => {
    expect(readViewChoice()).toBe("new");
    rememberViewChoice("classic");
    expect(readViewChoice()).toBe("classic");
    rememberViewChoice("new");
    expect(readViewChoice()).toBe("new");
  });
});
