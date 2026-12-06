import { readFileSync } from "node:fs";
import { browserStore, memoryStore, readerVersion } from "./store";
import { readFixture } from "./testData";

describe("the store of read replays", () => {
  it("names the reader that is installed", () => {
    const installed = JSON.parse(
      readFileSync(
        "node_modules/@fulllifegames/replay-scout/package.json",
        "utf8",
      ),
    ) as { version: string };
    // a new reader reads the replays again: bump readerVersion with the package
    expect(readerVersion).toBe(`replay-scout ${installed.version}`);
  });

  it("gives back what it holds and drops the oldest beyond its limit", async () => {
    const store = memoryStore(2);
    await store.put([
      readFixture("gen9ou-2661677128", "old", 100),
      readFixture("gen9ou-2661677128", "new", 300),
    ]);
    await store.put([readFixture("smogtours-gen4ou-973490", "middle", 200)]);
    const found = await store.get(["old", "middle", "new", "never"]);
    expect([...found.keys()].sort()).toEqual(["middle", "new"]);
    expect(found.get("middle")?.formatId).toBe("gen4ou");
  });

  it("lives in memory where the browser has no IndexedDB", async () => {
    const store = browserStore("test", 10);
    await store.put([readFixture("gen9ou-2661677128", "x")]);
    const found = await store.get(["x"]);
    expect(found.get("x")?.id).toBe("x");
  });
});
