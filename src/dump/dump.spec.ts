import type { SmogonDumpResult } from "@/types/smogonDumpResult";
import {
  countDumpFilters,
  defaultDumpState,
  dumpTextExport,
  filterDumpTeams,
  parseDumpEntries,
  parseDumpState,
  sortDumpTeams,
  toDumpQuery,
} from "./dump";

const samplePasteA = `Kingambit @ Leftovers
Ability: Supreme Overlord
Tera Type: Fairy
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Swords Dance
- Kowtow Cleave
- Sucker Punch
- Iron Head

Great Tusk @ Heavy-Duty Boots
Ability: Protosynthesis
Tera Type: Water
EVs: 252 Atk / 4 Def / 252 Spe
Jolly Nature
- Headlong Rush
- Ice Spinner
- Rapid Spin
- Stealth Rock

Gholdengo @ Air Balloon
Ability: Good as Gold
Tera Type: Fairy
- Shadow Ball
- Make It Rain
- Recover
- Nasty Plot

Dragapult @ Choice Specs
Ability: Infiltrator
- Draco Meteor
- Shadow Ball
- U-turn
- Flamethrower

Zamazenta @ Heavy-Duty Boots
Ability: Dauntless Shield
- Body Press
- Crunch
- Iron Defense
- Roar

Alomomola @ Assault Vest
Ability: Regenerator
- Flip Turn
- Scald
- Mirror Coat
- Play Rough`;

const samplePasteB = `Tyranitar @ Chople Berry
Ability: Sand Stream
- Stealth Rock
- Pursuit
- Crunch
- Fire Blast

Latios @ Choice Specs
Ability: Levitate
- Draco Meteor
- Surf
- Psyshock
- Trick

Excadrill @ Leftovers
Ability: Mold Breaker
- Earthquake
- Iron Head
- Rapid Spin
- Toxic

Keldeo @ Choice Scarf
Ability: Justified
- Hydro Pump
- Secret Sword
- Hidden Power Ice
- Surf

Ferrothorn @ Leftovers
Ability: Iron Barbs
- Spikes
- Power Whip
- Leech Seed
- Protect

Landorus-Therian @ Leftovers
Ability: Intimidate
- Earthquake
- U-turn
- Hidden Power Ice
- Stealth Rock`;

const entries: SmogonDumpResult[] = [
  {
    TeamString: samplePasteA,
    Likes: 42,
    PostDate: "2026-03-10",
    URL: "https://www.smogon.com/forums/threads/1/",
    PostedBy: "Alice",
    TeamTitle: "SV Balance",
    TeamTier: "OU",
    TeamLineUp: null,
    TeamTag: "Balance",
    RMT: true,
    Definition: "gen9ou",
    Koeffizient: 4.5,
  },
  {
    TeamString: samplePasteB,
    Likes: 12,
    PostDate: "2025-11-02",
    URL: "https://www.smogon.com/forums/threads/2/",
    PostedBy: "Let&#039;s Rumble &amp; Bob",
    TeamTitle: "BW &quot;Sand&quot;",
    TeamTier: "OU",
    TeamLineUp: null,
    TeamTag: "Sand",
    RMT: false,
    Definition: "gen9gen9ouarchive",
    Koeffizient: 8.2,
  },
  {
    TeamString: "Pikachu @ Light Ball\n- Thunderbolt",
    Likes: 99,
    PostDate: "2026-01-01",
    URL: "https://www.smogon.com/forums/threads/3/",
    PostedBy: "Incomplete",
    TeamTitle: "Invalid 1-mon",
    TeamTier: "OU",
    TeamLineUp: null,
    TeamTag: "",
    RMT: false,
    Definition: "gen9ou",
    Koeffizient: 99,
  },
];

describe("Smogon Team Dump model", () => {
  const teams = parseDumpEntries("gen9ou.json", entries);

  it("parses only valid 6-Pokémon pastes, decodes HTML entities, and keeps canonical dump format", () => {
    expect(teams).toHaveLength(2);
    expect(teams[0].author).toBe("Alice");
    expect(teams[0].score).toBe(4.5);
    expect(teams[0].likes).toBe(42);
    expect(teams[0].rmt).toBe(true);
    expect(teams[0].rawPaste).toContain("EVs: 252 HP / 252 Atk / 4 SpD");
    expect(teams[0].team.pokemon.every((mon) => !mon.lead)).toBe(true);
    expect(teams[1].author).toBe("Let's Rumble & Bob");
    expect(teams[1].title).toBe('BW "Sand"');
    // Canonical dump format overrides raw Smogon subforum slug
    expect(teams[1].formatId).toBe("gen9ou");
  });

  it("filters by Pokémon/move conditions, author, likes, score, RMT, and free text", () => {
    expect(
      filterDumpTeams(teams, {
        ...defaultDumpState(),
        has: [[{ kind: "pokemon", name: "Kingambit", exclude: false }]],
      }),
    ).toHaveLength(1);
    expect(
      filterDumpTeams(teams, {
        ...defaultDumpState(),
        has: [
          [
            {
              kind: "move",
              name: "Stealth Rock",
              on: "Great Tusk",
              exclude: false,
            },
          ],
        ],
      }),
    ).toHaveLength(1);
    expect(
      filterDumpTeams(teams, { ...defaultDumpState(), author: "bob" }),
    ).toHaveLength(1);
    expect(
      filterDumpTeams(teams, { ...defaultDumpState(), rmtOnly: true }),
    ).toHaveLength(1);
    expect(
      filterDumpTeams(teams, { ...defaultDumpState(), minLikes: 20 }),
    ).toHaveLength(1);
    expect(
      filterDumpTeams(teams, { ...defaultDumpState(), minScore: 6 }),
    ).toHaveLength(1);
    expect(
      filterDumpTeams(teams, { ...defaultDumpState(), text: "excadrill" }),
    ).toHaveLength(1);
  });

  it("sorts by score, likes, date, and author", () => {
    expect(sortDumpTeams(teams, "score", false)[0].author).toBe(
      "Let's Rumble & Bob",
    );
    expect(sortDumpTeams(teams, "likes", false)[0].author).toBe("Alice");
    expect(sortDumpTeams(teams, "date", false)[0].author).toBe("Alice");
    expect(sortDumpTeams(teams, "author", false)[0].author).toBe("Alice");
    expect(sortDumpTeams(teams, "author", true)[0].author).toBe(
      "Let's Rumble & Bob",
    );
  });

  it("round-trips its URL state and leaves defaults out", () => {
    expect(toDumpQuery(defaultDumpState())).toEqual({});
    const custom = {
      ...defaultDumpState(),
      dumps: ["gen9ou.json", "gen7ou.json"],
      text: "sand",
      has: [[{ kind: "pokemon" as const, name: "Kingambit", exclude: false }]],
      author: "Alice",
      rmtOnly: true,
      minScore: 2,
      minLikes: 10,
      tab: "stats" as const,
      sort: "likes" as const,
      reversed: true,
      as: "text" as const,
      statsFormat: "gen9ou",
      statsTable: "moves",
    };
    expect(countDumpFilters(custom)).toBe(6);
    expect(parseDumpState(toDumpQuery(custom))).toEqual(custom);
  });

  it("exports complete pastes in the Classic Smogon Dump text layout", () => {
    const text = dumpTextExport([teams[0]]);
    expect(text).toContain("4.5 Score, 42 Likes, posted by Alice:");
    expect(text).toContain("EVs: 252 HP / 252 Atk / 4 SpD");
  });
});
