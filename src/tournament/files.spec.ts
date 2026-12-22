import { playerPath } from "./files";

const answerWith = (status: number, file?: unknown) =>
  vi.fn(async () => ({
    ok: status < 400,
    status,
    json: async () => file,
  }));

// the collector's tests hold the same names (NamesAPlayersFileByTheKey in MatchGamesTests.cs)
describe("the address of a Player's file", () => {
  it.each([
    ["soulwind", "soulwind"],
    ["a-b_c9", "a-b_c9"],
    ["cl main", "cl~20main"],
    ["éric", "~c3~a9ric"],
    ["som/05", "som~2f05"],
    ["..", "~2e~2e"],
    ["sacri&#039;", "sacri~26~23039~3b"],
    ["miyami~~~", "miyami~7e~7e~7e"],
    ["Upper", "~55pper"],
    ["白", "~e7~99~bd"],
  ])("names the file of %s", (key, name) => {
    expect(playerPath(key)).toBe(`Players/${name}.json`);
  });

  it("knows no file for a key that is too long for a file name", () => {
    expect(playerPath("a".repeat(200))).not.toBeNull();
    expect(playerPath("a".repeat(201))).toBeNull();
    expect(playerPath("é".repeat(34))).toBeNull();
  });
});

describe("loading a Player's file", () => {
  beforeEach(() => {
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks once, also when there is none", async () => {
    const fetch = answerWith(404);
    vi.stubGlobal("fetch", fetch);
    const { loadPlayerFile } = await import("./files");
    await expect(loadPlayerFile("alice")).resolves.toBeNull();
    await expect(loadPlayerFile("alice")).resolves.toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);

    await expect(loadPlayerFile("é".repeat(34))).resolves.toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("fails when the site does, and tries again the next time", async () => {
    vi.stubGlobal("fetch", answerWith(500));
    const { loadPlayerFile } = await import("./files");
    await expect(loadPlayerFile("alice")).rejects.toThrow(
      "Players/alice.json answered with 500",
    );
    const file = { v: 1, matches: [] };
    vi.stubGlobal("fetch", answerWith(200, file));
    await expect(loadPlayerFile("alice")).resolves.toEqual(file);
  });
});
