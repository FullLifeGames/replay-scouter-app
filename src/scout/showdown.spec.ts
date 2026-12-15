import {
  createDownloader,
  replayIdsIn,
  replayJsonUrl,
  searchUrl,
  ShowdownError,
  type Fetch,
} from "./showdown";

const answer = (status: number, body: unknown = null) => ({
  status,
  ok: status >= 200 && status < 300,
  json: async () => body,
});

describe("Showdown's addresses", () => {
  it("asks the search for a name, a Format and a time to go back from", () => {
    expect(searchUrl({ user: "soulwind", format: "gen9ou", before: 123 })).toBe(
      "https://replay.pokemonshowdown.com/search.json?user=soulwind&format=gen9ou&before=123",
    );
    expect(searchUrl({ format: "gen1ou" })).toBe(
      "https://replay.pokemonshowdown.com/search.json?format=gen1ou",
    );
    expect(replayJsonUrl("gen9ou-12-abcpw")).toBe(
      "https://replay.pokemonshowdown.com/gen9ou-12-abcpw.json",
    );
  });

  it("finds replays in pasted text, private ones with their password", () => {
    expect(
      replayIdsIn(
        "https://replay.pokemonshowdown.com/gen9ou-2301234567?p2\n" +
          "replay.pokemonshowdown.com/smogtours-gen4ou-973490, gen9ou-2301234567 " +
          "https://replay.pokemonshowdown.com/gen9ou-2309999999-xyzabcpw nonsense",
      ),
    ).toEqual([
      "gen9ou-2301234567",
      "smogtours-gen4ou-973490",
      "gen9ou-2309999999-xyzabcpw",
    ]);
  });
});

describe("the downloader", () => {
  it("runs at most four downloads at once", async () => {
    let running = 0;
    let most = 0;
    const releases: (() => void)[] = [];
    const fetch: Fetch = async () => {
      running++;
      most = Math.max(most, running);
      await new Promise<void>((resolve) => releases.push(resolve));
      running--;
      return answer(200, {});
    };
    const downloader = createDownloader({ fetch });
    const all = Promise.all(
      Array.from({ length: 10 }, (_, index) => downloader.json(`/${index}`)),
    );
    for (let round = 0; round < 10; round++) {
      await vi.waitFor(() => expect(releases.length).toBeGreaterThan(0));
      releases.shift()!();
    }
    await all;
    expect(most).toBe(4);
  });

  it("waits when Showdown says too many requests, then tries again", async () => {
    const answers = [answer(429), answer(429), answer(200, { id: "x" })];
    const waits: number[] = [];
    const pauses: (number | null)[] = [];
    let now = 1000;
    const downloader = createDownloader({
      fetch: async () => answers.shift()!,
      pause: 100,
      now: () => now,
      wait: async (milliseconds) => {
        waits.push(milliseconds);
        now += milliseconds;
      },
      onPause: (until) => pauses.push(until),
    });
    expect(await downloader.json("/x")).toEqual({ id: "x" });
    expect(waits).toEqual([100, 200]);
    expect(pauses).toEqual([1100, null, 1300, null]);
  });

  it("gives null for a replay the site does not have and fails on other errors", async () => {
    const downloader = createDownloader({
      fetch: async (url) => answer(url === "/gone" ? 404 : 403),
    });
    expect(await downloader.json("/gone")).toBeNull();
    await expect(downloader.json("/refused")).rejects.toBeInstanceOf(
      ShowdownError,
    );
  });

  it("stops when the search is stopped", async () => {
    const controller = new AbortController();
    const downloader = createDownloader({
      fetch: async (_, init) => {
        init?.signal?.throwIfAborted();
        return answer(200, {});
      },
    });
    controller.abort();
    await expect(
      downloader.json("/x", controller.signal),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("aborts queued requests immediately without waiting for active slots", async () => {
    const releases: (() => void)[] = [];
    const downloader = createDownloader({
      concurrency: 1,
      fetch: async () => {
        await new Promise<void>((resolve) => releases.push(resolve));
        return answer(200, { ok: true });
      },
    });
    const first = downloader.json("/1");
    const controller = new AbortController();
    const queued = downloader.json("/2", controller.signal);
    controller.abort();
    await expect(queued).rejects.toMatchObject({ name: "AbortError" });
    releases.shift()!();
    await first;
  });

  it("honours Retry-After headers on 429 responses", async () => {
    const waits: number[] = [];
    let now = 1000;
    const answers = [
      {
        status: 429,
        ok: false,
        headers: {
          get: (name: string) => (name === "retry-after" ? "3" : null),
        },
        json: async () => null,
      },
      answer(200, { id: "ok" }),
    ];
    const downloader = createDownloader({
      fetch: async () => answers.shift()!,
      pause: 100,
      now: () => now,
      wait: async (ms) => {
        waits.push(ms);
        now += ms;
      },
    });
    expect(await downloader.json("/x")).toEqual({ id: "ok" });
    expect(waits).toEqual([3000]);
  });
});
