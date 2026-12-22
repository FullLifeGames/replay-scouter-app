import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import mitt from "mitt";
import type { ComponentCustomProperties } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";
import createCustomRouter, { routes } from "@/router";
import { rememberViewChoice } from "@/scout/search";
import { logs, replayFile, type Fixture } from "@/scout/testData";
import ScouterPage from "./ScouterPage.vue";

const day = 86_400;

/** Replays a page holds: 1 in the tests of reading deeper, so Histriman's two replays are two pages. */
const paging = vi.hoisted(() => ({ size: 200 }));
vi.mock("@/scout/scouting", async (original) => {
  const actual = await original<typeof import("@/scout/scouting")>();
  return {
    ...actual,
    get pageSize() {
      return paging.size;
    },
  };
});

/** Showdown's replay site: Histriman's two Gen 9 OU replays and one Gen 4 OU replay of starmaster's. */
const replays: Record<
  string,
  { fixture: Fixture; time: number; user: string }
> = {
  "gen9ou-2": {
    fixture: "gen9ou-2661677128",
    time: 20_000 * day,
    user: "histriman",
  },
  "gen9ou-1": {
    fixture: "gen9ou-2661677128",
    time: 19_990 * day,
    user: "histriman",
  },
  "smogtours-gen4ou-973490": {
    fixture: "smogtours-gen4ou-973490",
    time: 19_000 * day,
    user: "starmaster",
  },
};

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status === 200,
    status,
    json: () => Promise.resolve(body),
  });

const answer = (url: string) => {
  const address = new URL(url);
  if (!address.host.startsWith("replay.")) {
    // the Tournament data: no Players
    return json({ v: 1, formats: [], players: [] });
  }
  if (address.pathname === "/search.json") {
    const user = address.searchParams.get("user");
    const format = address.searchParams.get("format");
    return json(
      Object.entries(replays)
        .filter(
          ([id, replay]) =>
            (!user || replay.user === user) && (!format || id.includes(format)),
        )
        .map(([id, replay]) => ({
          id,
          format: "",
          uploadtime: replay.time,
          players: [],
          rating: null,
          private: 0,
          password: null,
        })),
    );
  }
  const id = address.pathname.slice(1).replace(".json", "");
  const replay = replays[id];
  return replay
    ? json(replayFile(replay.fixture, id, replay.time))
    : json(null, 404);
};

/** Lets the downloads finish and the Games read show. */
const settle = async () => {
  for (let round = 0; round < 5; round++) {
    await flushPromises();
    await vi.advanceTimersByTimeAsync(200);
  }
};

const textOf = (wrapper: { text: () => string }) =>
  wrapper.text().replaceAll(/\s+/g, " ");

describe("the Replay Scouter page", () => {
  let router: Router;
  let wrapper: VueWrapper;

  const open = async (path: string) => {
    router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(path);
    await router.isReady();
    wrapper = mount(ScouterPage, {
      attachTo: document.body,
      global: {
        plugins: [router],
        config: {
          globalProperties: {
            emitter: mitt(),
          } as unknown as ComponentCustomProperties,
        },
      },
    });
    await settle();
  };

  const tab = async (label: string) => {
    const button = wrapper
      .findAll('[role="tab"]')
      .find((entry) => entry.text().startsWith(label))!;
    await button.trigger("click");
    await flushPromises();
  };

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn(answer));
  });

  afterEach(() => {
    wrapper.unmount();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    paging.size = 200;
  });

  it("starts with streamlined options and scouts directly into Teams by default", async () => {
    await open("/replayScouter");
    expect(wrapper.find(".sv-start").exists()).toBe(true);
    expect(textOf(wrapper)).toContain("Quick Formats");
    expect(textOf(wrapper)).toContain("Played between");

    const input = wrapper.get("#sv-start-search");
    await input.setValue("Histriman");
    await input.trigger("keydown", { key: "Enter" });
    expect(textOf(wrapper.get(".sv-chipbox"))).toContain("Player Histriman");
    await wrapper.get(".sv-scout").trigger("click");
    await settle();

    expect(router.currentRoute.value.query).toEqual({ name: "Histriman" });
    expect(textOf(wrapper.get(".sv-querybar"))).toContain("2 Games · 1 Team");
    expect(textOf(wrapper)).toContain("All replays read");
    // Teams tab is shown first (familiar to Classic users!)
    expect(wrapper.findAll(".tt-teamrow")).toHaveLength(1);
    expect(textOf(wrapper.get(".tt-teamrow"))).toContain("2 Games");
    expect(textOf(wrapper.get(".tt-teamrow"))).toContain("2–0");

    // Switching to Games shows each replay with W/L badge and details
    await tab("Games");
    expect(wrapper.findAll(".tt-match")).toHaveLength(2);
    const first = wrapper.get(".tt-match");
    expect(textOf(first.get(".tt-side"))).toContain(
      "Histriman · led Grimmsnarl",
    );
    expect(textOf(first.get(".tt-score"))).toContain("W");
    const metaSpans = first
      .findAll(".tt-mmeta > span")
      .map((item) => textOf(item));
    expect(metaSpans).toEqual(
      expect.arrayContaining(["6 turns", "rated 1311"]),
    );
    expect(metaSpans).not.toContain("forfeit");
  });

  it("scouts the replay links pasted on the start page", async () => {
    await open("/replayScouter");
    await wrapper
      .get("#sv-start-replays")
      .setValue("https://replay.pokemonshowdown.com/smogtours-gen4ou-973490");
    await wrapper
      .findAll("button")
      .find((button) => textOf(button) === "Scout 1 replay")!
      .trigger("click");
    await settle();
    expect(wrapper.find(".sv-start").exists()).toBe(false);
    expect(textOf(wrapper.get(".sv-querybar"))).toContain("1 Game");
  });

  it("finds a Format by its Smogon short name, like 'BW OU' for [Gen 5] OU", async () => {
    await open("/replayScouter");
    await wrapper.get("#sv-start-search").setValue("BW OU");
    const options = wrapper
      .findAll('.tt-sugg [role="option"]')
      .map((option) => textOf(option));
    expect(options[0]).toContain("[Gen 5] OU");
  });

  it("opens a Classic view link and shows its Teams, Games, Stats and Profile", async () => {
    await open("/replayScouter?name=Histriman&tier=gen9ou");
    expect(wrapper.findAll(".tt-teamrow")).toHaveLength(1);

    // a Team opens from its line and closes from it again
    const head = wrapper.get(".tt-teamhead");
    await head.trigger("click");
    expect(wrapper.find(".tt-teambody").exists()).toBe(true);
    await head.trigger("click");
    expect(wrapper.find(".tt-teambody").exists()).toBe(false);

    // Games tab opens into both Teams and how it went
    await tab("Games");
    expect(router.currentRoute.value.query.tab).toBe("games");
    expect(wrapper.findAll(".tt-match")).toHaveLength(2);
    await wrapper.get(".tt-mrow").trigger("click");
    expect(textOf(wrapper.get(".tt-games"))).toContain(
      "Histriman led Grimmsnarl",
    );
    expect(textOf(wrapper.get(".tt-games"))).toContain("hylyght led Garchomp");

    await tab("Stats");
    expect(textOf(wrapper.get(".tt-kpis"))).toMatch(/Won\s*100%/);
    // Games, without the Matches and Tournaments of the Tournament statistics
    expect(wrapper.findAll(".tt-kpis")).toHaveLength(1);
    expect(textOf(wrapper)).toContain("Show its Games →");

    await tab("Profile");
    expect(textOf(wrapper.get(".sv-profile"))).toContain("Histriman");
    expect(textOf(wrapper.get(".sv-profile"))).toContain("Plays most against");
  });

  it("shows the Profile tab for multi-alt player searches too", async () => {
    await open("/replayScouter?name=Histriman,starmaster");
    const tabLabels = wrapper
      .findAll('[role="tab"]')
      .map((entry) => entry.text());
    expect(tabLabels.some((label) => label.startsWith("Profile"))).toBe(true);
  });

  it("filters the Games read at once, shows active filter chips, and does not ask Showdown again", async () => {
    await open("/replayScouter?name=Histriman&tab=games");
    const asked = vi.mocked(fetch).mock.calls.length;
    const lost = wrapper
      .findAll(".tt-seg button")
      .find((button) => button.text() === "Lost")!;
    await lost.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({
      name: "Histriman",
      res: "lost",
      tab: "games",
    });
    expect(wrapper.find(".tt-activebar").exists()).toBe(true);
    expect(textOf(wrapper.get(".tt-activebar"))).toContain("Lost");
    expect(wrapper.findAll(".tt-match")).toHaveLength(0);
    expect(textOf(wrapper)).toContain("No Games fit the filters.");
    expect(vi.mocked(fetch).mock.calls.length).toBe(asked);
  });

  it("keeps the Games of offline replay files when the tab changes", async () => {
    await open("/replayScouter");
    const input = wrapper.get('.sv-start input[type="file"]');
    // jsdom's File cannot give its text: the import reads only the name and the text
    const file = {
      name: "gen9ou-2661677128.log",
      text: () => Promise.resolve(logs["gen9ou-2661677128"].log),
    };
    Object.defineProperty(input.element, "files", {
      value: [file],
      configurable: true,
    });
    await input.trigger("change");
    await settle();
    expect(wrapper.find(".sv-start").exists()).toBe(false);
    expect(textOf(wrapper.get(".sv-querybar"))).toContain("1 Game");

    await tab("Games");
    await settle();
    expect(wrapper.find(".sv-start").exists()).toBe(false);
    expect(wrapper.findAll(".tt-match")).toHaveLength(1);
    // offline files never render dead Showdown links
    expect(wrapper.get(".tt-match").findAll("a")).toHaveLength(0);
    expect(textOf(wrapper.get(".tt-match"))).toContain("local file");
    // the URL cannot bring a visitor's own file back: it holds what it can
    expect(router.currentRoute.value.query).toEqual({
      local: "1",
      tab: "games",
    });

    await tab("Stats");
    await tab("Teams");
    await settle();
    expect(wrapper.find(".sv-start").exists()).toBe(false);
    expect(wrapper.findAll(".tt-teamrow")).toHaveLength(2);
    expect(vi.mocked(fetch)).not.toHaveBeenCalledWith(
      expect.stringContaining("replay."),
      expect.anything(),
    );
  });

  it("keeps numeric .log, .json, and name-scoped offline imports out of the URL", async () => {
    const upload = async (name: string, content: string) => {
      const input = wrapper.get('.sv-start input[type="file"]');
      Object.defineProperty(input.element, "files", {
        value: [{ name, text: () => Promise.resolve(content) }],
        configurable: true,
      });
      await input.trigger("change");
      await settle();
    };

    // Numeric filename ("local-12345") must not look like a Showdown replay id
    await open("/replayScouter");
    await upload("12345.log", logs["gen9ou-2661677128"].log);
    await tab("Games");
    await settle();
    expect(router.currentRoute.value.query).toEqual({
      local: "1",
      tab: "games",
    });
    expect(wrapper.findAll(".tt-match")).toHaveLength(1);

    // Uploaded .json with a Showdown-shaped id + typed player name stays offline and out of the URL
    wrapper.unmount();
    await open("/replayScouter");
    const searchInput = wrapper.get("#sv-start-search");
    await searchInput.setValue("Histriman");
    await searchInput.trigger("keydown", { key: "Enter" });
    await upload(
      "gen9ou-9999999.json",
      JSON.stringify({
        id: "gen9ou-9999999",
        format: "[Gen 9] OU",
        formatid: "gen9ou",
        log: logs["gen9ou-2661677128"].log,
      }),
    );
    await tab("Games");
    await settle();
    expect(router.currentRoute.value.query).toEqual({
      local: "1",
      tab: "games",
    });
    expect(wrapper.findAll(".tt-match")).toHaveLength(1);
    expect(vi.mocked(fetch)).not.toHaveBeenCalledWith(
      expect.stringContaining("replay."),
      expect.anything(),
    );
  });

  /** Opens replay files of the visitor's computer on the start page; jsdom's File cannot give its text. */
  const upload = async (...files: { name: string; content: string }[]) => {
    const input = wrapper.get('.sv-start input[type="file"]');
    Object.defineProperty(input.element, "files", {
      value: files.map(({ name, content }) => ({
        name,
        text: () => Promise.resolve(content),
      })),
      configurable: true,
    });
    await input.trigger("change");
    await settle();
  };

  it("marks an offline session in the URL and leaves it for the navbar's bare Scouter link", async () => {
    await open("/replayScouter");
    await upload({ name: "a.log", content: logs["gen9ou-2661677128"].log });
    expect(router.currentRoute.value.query).toEqual({ local: "1" });

    await router.push("/replayScouter");
    await settle();
    expect(wrapper.find(".sv-start").exists()).toBe(true);

    // Back to the offline session, while the page is open
    router.back();
    await settle();
    expect(router.currentRoute.value.query).toEqual({ local: "1" });
    expect(wrapper.find(".sv-start").exists()).toBe(false);
    expect(textOf(wrapper.get(".sv-querybar"))).toContain("1 Game");

    // Going from an offline session to an online search, then Back, still restores the offline session
    await router.push({
      path: "/replayScouter",
      query: { name: "Histriman" },
    });
    await settle();
    expect(textOf(wrapper.get(".sv-querybar"))).toContain("2 Games");

    router.back();
    await settle();
    expect(router.currentRoute.value.query).toEqual({ local: "1" });
    expect(wrapper.find(".sv-start").exists()).toBe(false);
    expect(textOf(wrapper.get(".sv-querybar"))).toContain("1 Game");
  });

  it("prefers the longer log on duplicate battles and reports skipped unreadable files", async () => {
    await open("/replayScouter");
    const fullLog = logs["gen9ou-2661677128"].log;
    const partialLog = fullLog.split("\n").slice(0, 25).join("\n");
    await upload(
      { name: "partial.log", content: partialLog },
      { name: "full.log", content: fullLog },
      { name: "not-a-replay.txt", content: "hello world" },
    );
    expect(textOf(wrapper.get(".sv-querybar"))).toContain("1 Game");
    expect(textOf(wrapper.get(".tt-toast"))).toContain(
      "Skipped 1 unreadable file",
    );
    await tab("Games");
    await settle();
    // Full log won over the truncated 25-line log (has the 6 turns from the finished battle)
    expect(textOf(wrapper.get(".tt-match"))).toContain("6 turns");
  });

  it("allows partial opponent names in the Opponent filter", async () => {
    await open("/replayScouter?name=Histriman&tab=games");
    const input = wrapper.get("#sv-opponent");
    await input.trigger("focus");
    await input.setValue("-FLG");
    await input.trigger("keydown", { key: "Enter" });
    await settle();
    expect(router.currentRoute.value.query.opp).toBe("-FLG");
    expect(textOf(wrapper.get(".tt-activebar .tt-chip.neg"))).toContain("FLG");
  });

  it("ranks newer-generation VGC formats ahead of older ones in the search box", async () => {
    await open("/replayScouter");
    const input = wrapper.get("#sv-start-search");
    await input.setValue("VGC");
    const options = wrapper
      .findAll(".tt-sugg [role='option']")
      .map((option) => textOf(option));
    expect(options.some((label) => label.includes("[Gen 9] VGC"))).toBe(true);
  });

  it("says why an offline link opened again shows no Games", async () => {
    await open("/replayScouter?local=1&tab=games");
    expect(wrapper.find(".sv-start").exists()).toBe(true);
    expect(textOf(wrapper.get(".sv-start"))).toContain("open them again");
  });

  it("counts a battle once when two files hold it, and two battles in files of the same name twice", async () => {
    await open("/replayScouter");
    const log = logs["gen9ou-2661677128"].log;
    await upload(
      { name: "battle.log", content: log },
      {
        name: "battle (1).html",
        content: `<script type="text/plain" class="battle-log-data">${log}</script>`,
      },
      // another folder's battle.log
      { name: "battle.log", content: logs["smogtours-gen4ou-973490"].log },
    );
    expect(textOf(wrapper.get(".sv-querybar"))).toContain("2 Games");
    // one Game of each battle
    const formats = textOf(wrapper.get(".sv-fgrid"));
    expect(formats).toContain("SV OU 1");
    expect(formats).toContain("DPP OU 1");
  });

  it("leaves out the Games against an opponent typed with a minus", async () => {
    await open("/replayScouter?name=Histriman&tab=games");
    expect(wrapper.findAll(".tt-match")).toHaveLength(2);

    const input = wrapper.get("#sv-opponent");
    await input.trigger("focus");
    await input.setValue("-hyl");
    await input.trigger("keydown", { key: "Enter" });
    await settle();

    expect(router.currentRoute.value.query.opp).toBe("-hylyght");
    expect(wrapper.findAll(".tt-match")).toHaveLength(0);
    expect(textOf(wrapper.get(".tt-activebar .tt-chip.neg"))).toContain(
      "hylyght",
    );

    // a click on the name keeps those Games instead
    await wrapper.get(".sv-fgrid .tt-chip.neg .name").trigger("click");
    await settle();
    expect(router.currentRoute.value.query.opp).toBe("hylyght");
    expect(wrapper.findAll(".tt-match")).toHaveLength(2);
  });

  it("leaves an opponent, a Format or a Pokémon out on Ctrl+click in Profile, and keeps only them on a click", async () => {
    const rival = () =>
      wrapper
        .findAll(".sv-pcard .tt-kv button")
        .find((button) => button.text() === "hylyght")!;
    await open("/replayScouter?name=Histriman&tab=profile");
    expect(textOf(wrapper.get(".sv-profile"))).toContain(
      "Ctrl+click leaves out",
    );

    await rival().trigger("click", { ctrlKey: true });
    await settle();
    expect(router.currentRoute.value.query).toMatchObject({
      opp: "-hylyght",
    });

    wrapper.unmount();
    await open("/replayScouter?name=Histriman&tab=profile");
    await rival().trigger("click");
    await settle();
    expect(router.currentRoute.value.query).toMatchObject({ opp: "hylyght" });

    const tile = wrapper.get(".sv-ptile");
    const mon = textOf(tile.get(".sv-ptilename"));
    await tile.trigger("click", { metaKey: true });
    await settle();
    expect(router.currentRoute.value.query).toMatchObject({
      has: `-${mon}`,
      tab: "games",
    });

    wrapper.unmount();
    await open("/replayScouter?name=Histriman&tab=profile");
    await wrapper.get(".sv-fbar").trigger("click", { ctrlKey: true });
    await settle();
    expect(router.currentRoute.value.query).toMatchObject({ in: "-gen9ou" });
    expect(textOf(wrapper.get(".tt-activebar .tt-chip.neg"))).toContain(
      "SV OU",
    );
  });

  it("goes Back to the tab before, with the Games read", async () => {
    await open("/replayScouter?name=Histriman");
    await tab("Games");
    await tab("Stats");
    router.back();
    await settle();
    expect(router.currentRoute.value.query).toEqual({
      name: "Histriman",
      tab: "games",
    });
    expect(wrapper.findAll(".tt-match")).toHaveLength(2);
    router.back();
    await settle();
    expect(router.currentRoute.value.query).toEqual({ name: "Histriman" });
    expect(wrapper.findAll(".tt-teamrow")).toHaveLength(1);
  });

  it("reads a search as deep as before when the browser goes Back to it", async () => {
    paging.size = 1;
    await open("/replayScouter?name=Histriman&tab=games");
    expect(wrapper.findAll(".tt-match")).toHaveLength(1);
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Load all")!
      .trigger("click");
    await settle();
    expect(wrapper.findAll(".tt-match")).toHaveLength(2);
    expect(router.currentRoute.value.query.pages).toBe("all");

    await router.push({
      path: "/replayScouter",
      query: { name: "starmaster", tab: "games" },
    });
    await settle();
    expect(wrapper.findAll(".tt-match")).toHaveLength(1);

    router.back();
    await settle();
    expect(router.currentRoute.value.query).toMatchObject({
      name: "Histriman",
      pages: "all",
    });
    expect(wrapper.findAll(".tt-match")).toHaveLength(2);
  });

  it("reads one more page with Load older, and says so in the URL", async () => {
    paging.size = 1;
    await open("/replayScouter?name=Histriman&tab=games");
    await wrapper
      .findAll("button")
      .find((button) => button.text().includes("older"))!
      .trigger("click");
    await settle();
    expect(router.currentRoute.value.query.pages).toBe("2");
    expect(wrapper.findAll(".tt-match")).toHaveLength(2);
  });

  it("keeps reading when the URL deepens pages while page 1 is still loading", async () => {
    paging.size = 1;
    let release!: () => void;
    let held = false;
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (!held && url.includes("search.json")) {
          held = true;
          return new Promise((resolve) => {
            release = () => resolve(answer(url));
          });
        }
        return answer(url);
      }),
    );
    router = createRouter({ history: createMemoryHistory(), routes });
    await router.push("/replayScouter?name=Histriman&tab=games");
    await router.isReady();
    wrapper = mount(ScouterPage, {
      attachTo: document.body,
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
    // Deepen to pages=2 before page 1 resolves
    await router.push({
      path: "/replayScouter",
      query: { name: "Histriman", tab: "games", pages: "2" },
    });
    await flushPromises();
    release();
    await settle();
    expect(wrapper.findAll(".tt-match")).toHaveLength(2);
  });

  it("shows an empty state on Profile when filters exclude every Game", async () => {
    await open("/replayScouter?name=Histriman&tab=profile&res=lost");
    expect(textOf(wrapper.get(".sv-profile"))).toContain(
      "No Games fit the filters.",
    );
    expect(wrapper.find(".sv-activity").exists()).toBe(false);
  });

  it("reads a search again from the browser's store", async () => {
    await open("/replayScouter?name=Histriman");
    wrapper.unmount();
    vi.mocked(fetch).mockClear();
    await open("/replayScouter?name=Histriman");
    expect(wrapper.findAll(".tt-teamrow")).toHaveLength(1);
    const downloads = vi
      .mocked(fetch)
      .mock.calls.map(([url]) => String(url))
      .filter(
        (url) =>
          url.startsWith("https://replay.") && !url.includes("search.json"),
      );
    expect(downloads).toEqual([]);
  });
});

describe("the choice of the new Scouter", () => {
  beforeEach(() => localStorage.clear());

  it("opens the new Scouter by default for / and /scouter links, and honors Classic opt-out", async () => {
    const router = createCustomRouter(mitt());
    await router.push("/scouter?name=soulwind&tier=gen9ou");
    expect(router.currentRoute.value.path).toBe("/replayScouter");
    expect(router.currentRoute.value.query).toEqual({
      name: "soulwind",
      tier: "gen9ou",
    });

    rememberViewChoice("classic");
    await router.push("/scouter");
    expect(router.currentRoute.value.path).toBe("/scouter");

    rememberViewChoice("new");
    await router.push("/");
    expect(router.currentRoute.value.path).toBe("/replayScouter");
  });
});
