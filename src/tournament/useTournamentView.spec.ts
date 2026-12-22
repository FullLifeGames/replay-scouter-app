import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import mitt from "mitt";
import { computed, defineComponent, type ComponentCustomProperties } from "vue";
import type { Router } from "vue-router";
import type { MatchesFile } from "./files";
import { playerPart } from "./playerPart";
import {
  gen8ouFile,
  gen9ouFile,
  indexFile,
  playersFile,
  tournamentsFile,
} from "./testData";
import type { TournamentView } from "./useTournamentView";

/** Carol's file, and the same for a Player whose key holds the character that ends the Formats in a source. */
const carolsFile = playerPart(gen9ouFile, "carol");
const barKey = "carol|gen8ou";
const barFile: MatchesFile = {
  ...carolsFile,
  players: carolsFile.players.map(([key, name]) => [
    key === "carol" ? barKey : key,
    name,
  ]),
};

const everyFile: Record<string, unknown> = {
  "index.json": indexFile,
  "tournaments.json": tournamentsFile,
  "players.json": playersFile,
  "Formats/gen9ou.json": gen9ouFile,
  "Formats/gen8ou.json": gen8ouFile,
  "Players/carol.json": carolsFile,
  "Players/carol~7cgen8ou.json": barFile,
};

describe("which files a Player needs", () => {
  let router: Router;
  let wrapper: VueWrapper;
  let view: TournamentView;
  /** The files of Matches/ asked for since the last look, without the three every visit loads. */
  let asked: string[];
  let broken: string[];
  /** Files that arrive when their function is called. */
  let arrive: Map<string, () => void>;

  const newlyAsked = () => asked.splice(0).sort();
  const shown = () => ({
    matches: view.result.value.matches.length,
    loading: view.loading.value,
    failure: view.failure.value,
  });

  const go = async (query: Record<string, string>) => {
    await router.push({ path: "/tournamentTeams", query });
    await flushPromises();
  };

  const open = async (query: Record<string, string>) => {
    // the files are loaded once per visit: every test is a new one
    vi.resetModules();
    const { createMemoryHistory, createRouter } = await import("vue-router");
    const { provideTournamentView, routeName } =
      await import("./useTournamentView");
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: "/tournamentTeams",
          name: routeName,
          component: { render: () => null },
        },
      ],
    });
    await router.push({ path: "/tournamentTeams", query });
    const Page = defineComponent({
      setup: () => {
        view = provideTournamentView();
        return () => null;
      },
    });
    wrapper = mount(Page, {
      global: {
        plugins: [router],
        config: {
          globalProperties: {
            emitter: mitt(),
          } as unknown as ComponentCustomProperties,
        },
      },
    });
    await flushPromises();
  };

  beforeEach(() => {
    asked = [];
    broken = [];
    arrive = new Map();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const path = url.slice(url.indexOf("Matches/") + "Matches/".length);
        if (path.includes("/")) {
          asked.push(path);
        }
        if (arrive.has(path)) {
          await new Promise<void>((resolve) => arrive.set(path, resolve));
        }
        const status = broken.includes(path)
          ? 500
          : path in everyFile
            ? 200
            : 404;
        return {
          ok: status === 200,
          status,
          json: async () => everyFile[path],
        };
      }),
    );
  });
  afterEach(() => {
    wrapper.unmount();
    vi.unstubAllGlobals();
  });

  it("loads the Player's own file and nothing else, whatever Formats are chosen", async () => {
    await open({ p: "carol" });
    expect(newlyAsked()).toEqual(["Players/carol.json"]);
    expect(shown()).toEqual({ matches: 2, loading: false, failure: null });
    expect(view.progress.value).toBeNull();

    await go({ p: "carol", f: "gen9ou" });
    expect(shown()).toMatchObject({ matches: 2, loading: false });
    await go({ p: "carol", f: "gen8ou" });
    expect(shown()).toMatchObject({ matches: 0, loading: false });
    await go({ p: "carol" });
    expect(shown()).toMatchObject({ matches: 2, loading: false });
    expect(newlyAsked()).toEqual([]);

    // everyone's Matches are not in it
    await go({ f: "gen9ou" });
    expect(newlyAsked()).toEqual(["Formats/gen9ou.json"]);
    expect(shown()).toMatchObject({ matches: 4, loading: false });
  });

  it("opens a link with a Player and a Format from the Player's file", async () => {
    await open({ p: "carol", f: "gen9ou" });
    expect(newlyAsked()).toEqual(["Players/carol.json"]);
    expect(shown()).toEqual({ matches: 2, loading: false, failure: null });
  });

  it("needs nothing for a Player of the Formats on the page", async () => {
    await open({ f: "gen9ou" });
    newlyAsked();
    await go({ f: "gen9ou", p: "carol" });
    await go({ f: "gen9ou", p: "carol", q: "kingambit" });
    await go({ f: "gen9ou", p: "alice" });
    expect(newlyAsked()).toEqual([]);
    expect(shown()).toMatchObject({ matches: 3, loading: false });

    await go({ p: "carol" });
    expect(newlyAsked()).toEqual(["Players/carol.json"]);
    expect(shown()).toMatchObject({ matches: 2, loading: false });
  });

  it("reads the Formats of a Player without a file, the chosen ones or all", async () => {
    await open({ p: "alice", f: "gen9ou" });
    expect(newlyAsked()).toEqual(["Formats/gen9ou.json", "Players/alice.json"]);
    expect(shown()).toEqual({ matches: 3, loading: false, failure: null });

    await go({ p: "alice" });
    expect(newlyAsked()).toEqual([
      "Formats/gen8ou.json",
      "Formats/gen9ou.json",
    ]);
    expect(shown()).toMatchObject({ matches: 3, loading: false });

    // all of the Player's Matches are there now
    await go({ p: "alice", f: "gen8ou" });
    expect(newlyAsked()).toEqual([]);
    expect(shown()).toMatchObject({ matches: 1, loading: false });
  });

  it("takes a Player's key as it is", async () => {
    await open({ p: barKey, f: "gen9ou" });
    expect(newlyAsked()).toEqual(["Players/carol~7cgen8ou.json"]);
    expect(shown()).toEqual({ matches: 2, loading: false, failure: null });
  });

  it("knows the Player's name from their file, before the list of all Players is there", async () => {
    arrive.set("players.json", () => {});
    arrive.set("Players/carol.json", () => {});
    await open({ p: "carol" });
    const name = computed(() => view.playerName("carol"));
    expect(name.value).toBe("carol");

    arrive.get("Players/carol.json")!();
    await flushPromises();
    expect(shown()).toMatchObject({ matches: 2, loading: false });
    expect(name.value).toBe("Carol");
  });

  it("says so when the Player's file can't be loaded, and tries again", async () => {
    broken = ["Players/carol.json"];
    await open({ p: "carol" });
    expect(shown()).toEqual({
      matches: 0,
      loading: false,
      failure: "Players/carol.json answered with 500",
    });

    broken = [];
    await go({ p: "carol", f: "gen9ou" });
    expect(shown()).toEqual({ matches: 2, loading: false, failure: null });
  });
});
