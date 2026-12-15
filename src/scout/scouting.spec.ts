import { createScouting, queriesOf, type Progress } from "./scouting";
import { emptySearch, type Search } from "./search";
import {
  createDownloader,
  searchPageSize,
  type Fetch,
  type SearchEntry,
} from "./showdown";
import { memoryStore, type ReadReplay } from "./store";
import { replayFile, type Fixture } from "./testData";

const search = (patch: Partial<Search>): Search => ({
  ...emptySearch(),
  ...patch,
});

const entry = (id: string, uploadtime: number, isPrivate = 0): SearchEntry => ({
  id,
  format: "[Gen 9] OU",
  uploadtime,
  players: [],
  rating: null,
  private: isPrivate,
  password: null,
});

/**
 * A replay site: search results per query (newest first, paged as Showdown pages them) and replays by
 * id, each a fixture. It records what was asked.
 */
const site = (
  results: Record<string, SearchEntry[]>,
  replays: Record<string, Fixture>,
) => {
  const asked: string[] = [];
  const fetch: Fetch = async (url) => {
    asked.push(url);
    const address = new URL(url);
    if (address.pathname === "/search.json") {
      const before = Number(address.searchParams.get("before") ?? Infinity);
      const key = ["user", "format"]
        .map((name) => address.searchParams.get(name) ?? "")
        .join("|");
      const page = (results[key] ?? [])
        .filter((found) => found.uploadtime < before)
        .slice(0, searchPageSize + 1);
      return { status: 200, ok: true, json: async () => page };
    }
    const id = address.pathname.slice(1).replace(/\.json$/, "");
    const fixture = replays[id];
    return fixture
      ? {
          status: 200,
          ok: true,
          json: async () => replayFile(fixture, id, 1000),
        }
      : { status: 404, ok: false, json: async () => null };
  };
  return { fetch, asked };
};

const collect = async (
  scouting: ReturnType<typeof createScouting>,
  count: number,
) => {
  const read: [string, boolean][] = [];
  let last: Progress | null = null;
  await scouting.next(
    count,
    (replay, pasted) => read.push([replay.id, pasted]),
    (progress) => {
      last = progress;
    },
  );
  return { read, progress: last as Progress | null };
};

describe("what a search asks Showdown", () => {
  it("asks for each name in each Format, a name alone, or each Format alone", () => {
    expect(
      queriesOf(search({ names: ["Soul Wind", "vk"], formats: ["gen9ou"] })),
    ).toEqual([
      { user: "soulwind", format: "gen9ou" },
      { user: "vk", format: "gen9ou" },
    ]);
    expect(queriesOf(search({ names: ["vk"] }))).toEqual([{ user: "vk" }]);
    expect(queriesOf(search({ formats: ["gen1ou", "gen2ou"] }))).toEqual([
      { format: "gen1ou" },
      { format: "gen2ou" },
    ]);
    expect(queriesOf(search({ replays: ["gen9ou-1"] }))).toEqual([]);
  });
});

describe("a search", () => {
  // 120 replays of a's, every tenth also with b, and 30 of b's alone
  const ofA = Array.from({ length: 120 }, (_, index) =>
    entry(`a-${index}`, 10_000 - index * 10),
  );
  const ofB = [
    ...ofA.filter((_, index) => index % 10 === 0),
    ...Array.from({ length: 30 }, (_, index) =>
      entry(`b-${index}`, 9995 - index * 10),
    ),
  ].sort((x, y) => y.uploadtime - x.uploadtime);
  const replays: Record<string, Fixture> = Object.fromEntries(
    [...ofA, ...ofB].map((found) => [found.id, "gen9ou-2661677128" as Fixture]),
  );

  it("reads the newest replays across every query, each once, page by page", async () => {
    const { fetch, asked } = site({ "a|": ofA, "b|": ofB }, replays);
    const scouting = createScouting(
      search({ names: ["a", "b"] }),
      createDownloader({ fetch }),
      memoryStore(),
    );
    const first = await collect(scouting, 20);
    // the 20 newest: a's and b's own replays take turns
    expect(first.read.map(([id]) => id).sort()).toEqual(
      Array.from({ length: 10 }, (_, index) => [`a-${index}`, `b-${index}`])
        .flat()
        .sort(),
    );
    expect(first.progress).toEqual({
      asked: 20,
      read: 20,
      downloaded: 20,
      failed: 0,
    });
    expect(scouting.more()).toBe(true);

    const rest = await collect(scouting, 1000);
    expect(rest.read).toHaveLength(120 + 30 - 20);
    expect(scouting.more()).toBe(false);
    // a's 120 replays took three search pages, b's 42 one
    expect(asked.filter((url) => url.includes("search.json"))).toHaveLength(4);
    expect(asked.filter((url) => url.includes("before=9510"))).toHaveLength(1);
  });

  it("reads a replay read before from the store, without downloading it", async () => {
    const store = memoryStore();
    const first = site({ "a|": ofA.slice(0, 5) }, replays);
    await collect(
      createScouting(search({ names: ["a"] }), createDownloader(first), store),
      200,
    );
    const again = site(
      { "a|": [entry("a-new", 20_000), ...ofA.slice(0, 5)] },
      { ...replays, "a-new": "gen9ou-2661677128" },
    );
    const { read, progress } = await collect(
      createScouting(search({ names: ["a"] }), createDownloader(again), store),
      200,
    );
    expect(read.map(([id]) => id).sort()).toEqual(
      ["a-0", "a-1", "a-2", "a-3", "a-4", "a-new"].sort(),
    );
    expect(progress).toMatchObject({ read: 6, downloaded: 1 });
    expect(again.asked.filter((url) => !url.includes("search.json"))).toEqual([
      "https://replay.pokemonshowdown.com/a-new.json",
    ]);
  });

  it("goes back only to the first date, from the last date on", async () => {
    const day = 86_400;
    // d-n was uploaded on day n after 1 Jan 1970: d-2 on 3 Jan
    const dated = [5, 4, 3, 2, 1].map((days) =>
      entry(`d-${days}`, days * day + 100),
    );
    const { fetch, asked } = site(
      { "|gen9ou": dated },
      Object.fromEntries(dated.map((found) => [found.id, "gen9ou-2661677128"])),
    );
    const { read } = await collect(
      createScouting(
        search({
          formats: ["gen9ou"],
          since: "1970-01-03",
          until: "1970-01-04",
        }),
        createDownloader({ fetch }),
        memoryStore(),
      ),
      200,
    );
    expect(read.map(([id]) => id).sort()).toEqual(["d-2", "d-3"]);
    expect(asked[0]).toContain(`before=${4 * day}`);
  });

  it("reads pasted replays first, skips private ones and counts what is gone", async () => {
    const { fetch } = site(
      {
        "a|": [entry("a-0", 500), entry("secret", 400, 1), entry("gone", 300)],
      },
      { "a-0": "gen9ou-2661677128", pasted: "smogtours-gen4ou-973490" },
    );
    const { read, progress } = await collect(
      createScouting(
        search({ names: ["a"], replays: ["pasted"] }),
        createDownloader({ fetch }),
        memoryStore(),
      ),
      200,
    );
    expect(read.sort()).toEqual([
      ["a-0", false],
      ["pasted", true],
    ]);
    expect(progress).toEqual({ asked: 3, read: 2, downloaded: 2, failed: 1 });
  });

  it("keeps what it read in the store", async () => {
    const store = memoryStore();
    const { fetch } = site(
      { "a|": [entry("a-0", 500)] },
      {
        "a-0": "smogtours-gen4ou-973490",
      },
    );
    await collect(
      createScouting(
        search({ names: ["a"] }),
        createDownloader({ fetch }),
        store,
      ),
      200,
    );
    const found = await store.get(["a-0"]);
    const stored = found.get("a-0") as ReadReplay;
    expect(stored).toMatchObject({
      id: "a-0",
      formatId: "gen4ou",
      formatName: "[Gen 4] OU",
      time: 1000,
      views: 12,
    });
    expect(stored.game.sides[0].player).toBe("starmaster");
  });
});
