import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import mitt from "mitt";
import type { ComponentCustomProperties } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";
import { routes } from "@/router";
import {
  gen8ouFile,
  gen9ouFile,
  indexFile,
  now,
  playersFile,
  tournamentsFile,
} from "@/tournament/testData";
import { altYears } from "@/tournament/model";
import TournamentTeamsPage from "./TournamentTeamsPage.vue";

/** The files of Matches/ as the page fetches them; the Tournament file holds more than its own Matches. */
const files: Record<string, unknown> = {
  "index.json": indexFile,
  "tournaments.json": tournamentsFile,
  "players.json": playersFile,
  "Formats/gen9ou.json": gen9ouFile,
  "Formats/gen8ou.json": gen8ouFile,
  "Tournaments/spl-xvi.json": gen9ouFile,
  "Tournaments/ost-xx.json": gen9ouFile,
};

const answer = (url: string) => {
  const path = Object.keys(files).find((known) => url.endsWith(known));
  return Promise.resolve({
    ok: path !== undefined,
    status: path === undefined ? 404 : 200,
    json: () => Promise.resolve(files[path ?? ""]),
  });
};

const textOf = (wrapper: { text: () => string }) =>
  wrapper.text().replaceAll(/\s+/g, " ");

/** Answers every file but this one, which arrives when asked to. */
const holdBack = (path: string) => {
  let arrive: (() => void) | undefined;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith(path)) {
        await new Promise<void>((resolve) => (arrive = resolve));
      }
      return answer(url);
    }),
  );
  return () => arrive?.();
};

describe("the Tournament Teams page", () => {
  let router: Router;
  let wrapper: VueWrapper;

  const open = async (path: string) => {
    router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(path);
    await router.isReady();
    wrapper = mount(TournamentTeamsPage, {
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
  };

  const go = async (query: Record<string, string>) => {
    await router.push({ path: "/tournamentTeams", query });
    await flushPromises();
  };

  const head = () => textOf(wrapper.get(".tt-rhead"));

  const scoutLink = () =>
    wrapper
      .findAll("a")
      .find((link) => link.text() === "Scout their public replays");
  const openAll = async () => {
    for (const row of wrapper.findAll(".tt-mrow")) {
      await row.trigger("click");
    }
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now });
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn(answer));
  });

  afterEach(() => {
    wrapper.unmount();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("opens with [Gen 9] OU on a first visit and counts only its Games", async () => {
    await open("/tournamentTeams");
    expect(router.currentRoute.value.query).toEqual({ f: "gen9ou" });
    expect(textOf(wrapper.get(".tt-rhead"))).toContain("4 Matches · 5 Games");
    expect(wrapper.findAll(".tt-match")).toHaveLength(4);
  });

  describe("a Player without a Format", () => {
    it("shows the Matches of the Formats that are there while others load", async () => {
      const arrive = holdBack("Formats/gen8ou.json");
      await open("/tournamentTeams?p=bob");
      expect(head()).toContain("2 Matches · 4 Games · 1 of 2 Formats loaded…");
      expect(wrapper.findAll(".tt-match")).toHaveLength(2);

      arrive();
      await flushPromises();
      expect(head()).toContain("2 Matches · 4 Games");
      expect(head()).not.toContain("loaded");
    });

    it("says so when a Format can't be loaded", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) =>
          url.endsWith("gen8ou.json")
            ? { ok: false, status: 500 }
            : answer(url),
        ),
      );
      await open("/tournamentTeams?p=bob");
      expect(textOf(wrapper.get('[role="alert"]'))).toContain(
        "gen8ou.json answered with 500",
      );
    });

    it("drops the Player's Matches when another one is chosen meanwhile", async () => {
      const arrive = holdBack("Formats/gen8ou.json");
      await open("/tournamentTeams?p=bob");
      await go({ p: "dave" });
      expect(head()).toContain("1 Match · 1 Game");
      arrive();
      await flushPromises();
      expect(head()).toContain("1 Match · 1 Game");
    });
  });

  it("opens with the Formats of the last visit", async () => {
    localStorage.setItem("tournamentTeams.formats", "gen8ou");
    await open("/tournamentTeams");
    expect(router.currentRoute.value.query).toEqual({ f: "gen8ou" });
    expect(textOf(wrapper.get(".tt-rhead"))).toContain("1 Match · 1 Game");
  });

  it("shows a Match with its winner on the left and opens it into its Games", async () => {
    await open("/tournamentTeams?f=gen9ou&sort=games");
    const match = wrapper.get(".tt-match");
    expect(textOf(match.get(".tt-side"))).toContain("Alice");
    expect(textOf(match.get(".tt-score"))).toBe("2–1");

    await match.get(".tt-mrow").trigger("click");
    const games = match.findAll(".tt-game");
    expect(games).toHaveLength(3);
    // the Gen 8 Game belongs to the Match, but not to the search
    expect(games.map((game) => game.classes("off"))).toEqual([
      false,
      false,
      true,
    ]);
    expect(
      games[0].findAll("a").map((link) => link.attributes("href")),
    ).toEqual([
      "https://replay.pokemonshowdown.com/gen9ou-1",
      expect.stringContaining("gen9ou-1"),
      "https://www.smogon.com/forums/threads/100/",
    ]);
  });

  it("shows the replays' winner over the thread's and says where the sides are unknown", async () => {
    await open("/tournamentTeams?f=gen9ou");
    // the thread names Alice, the one replay has Carol winning
    const carolAlice = wrapper
      .findAll(".tt-match")
      .find(
        (match) =>
          textOf(match).includes("Alice") && textOf(match).includes("Carol"),
      );
    expect(textOf(carolAlice!.get(".tt-who b"))).toBe("Carol");
    expect(textOf(carolAlice!.get(".tt-score"))).toBe("1–0");
    expect(textOf(wrapper)).toContain("Thread: Carol vs Dave");
  });

  describe("the Alts of a Player", () => {
    it("stand beside the Smogon name and lead to the Scouter while they are in use", async () => {
      await open("/tournamentTeams?f=gen9ou&p=alice");
      expect(textOf(wrapper)).toContain("Alice as alice alt");
      expect(textOf(wrapper)).toContain("Alice· 1 Alt");
      expect(scoutLink()!.attributes("href")).toBe(
        "/replayScouter?name=Alice,alice+alt",
      );
      await openAll();
      expect(textOf(wrapper)).toContain("alice alt led Great Tusk");
    });

    it("are nowhere on the page once the Games are old", async () => {
      vi.setSystemTime(now + (altYears + 1) * 365.25 * 86_400_000);
      const gone = /alice.alt|bobby|xx_who/i;
      await open("/tournamentTeams?f=gen9ou&p=alice");
      await openAll();
      expect(textOf(wrapper)).toContain("Alice led Great Tusk");
      expect(wrapper.html()).toContain("Dragapult (Bob), turn 9");
      expect(wrapper.html()).not.toMatch(gone);
      expect(scoutLink()!.attributes("href")).toBe("/replayScouter?name=Alice");

      await go({ f: "gen9ou" });
      await openAll();
      expect(textOf(wrapper)).toContain("Side 2");
      expect(wrapper.html()).not.toMatch(gone);

      await go({ f: "gen9ou", tab: "teams" });
      for (const row of wrapper.findAll("[aria-expanded=false]")) {
        await row.trigger("click");
      }
      expect(textOf(wrapper)).toContain("Alice vs Bob");
      expect(wrapper.html()).not.toMatch(gone);
    });
  });

  it("filters by what a Team has and marks it", async () => {
    await open("/tournamentTeams?f=gen9ou&has=Gholdengo");
    expect(wrapper.findAll(".tt-match")).toHaveLength(3);
    expect(textOf(wrapper.get(".tt-filters"))).toContain("Gholdengo");
    expect(wrapper.findAll(".tt-match .tt-pi.has").length).toBeGreaterThan(0);

    // Bob won one Game with it, and so did whoever played Dave's side
    await go({ f: "gen9ou", has: "Gholdengo", res: "won" });
    expect(textOf(wrapper.get(".tt-rhead"))).toContain("2 Matches · 2 Games");
  });

  it("lands a pick of the search box in the matching filter", async () => {
    await open("/tournamentTeams?f=gen9ou");
    const search = wrapper.get("#tt-search");
    await search.setValue("vs dragap");
    await search.trigger("keydown", { key: "ArrowDown" });
    await search.trigger("keydown", { key: "Enter" });
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({
      f: "gen9ou",
      vs: "Dragapult",
    });
  });

  it("searches the typed text and keeps it beside a pick", async () => {
    await open("/tournamentTeams?f=gen9ou");
    const search = wrapper.get("#tt-search");
    await search.setValue("bobby");
    await search.trigger("keydown", { key: "Enter" });
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({
      f: "gen9ou",
      q: "bobby",
    });
    expect(textOf(wrapper.get(".tt-rhead"))).toContain("1 Match · 2 Games");

    await search.setValue("bobby gholden");
    await search.trigger("keydown", { key: "ArrowDown" });
    await search.trigger("keydown", { key: "Enter" });
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({
      f: "gen9ou",
      q: "bobby",
      has: "Gholdengo",
    });
    expect((search.element as HTMLInputElement).value).toBe("bobby");
  });

  it("shows all Formats of the latest Tournaments when no Format is chosen", async () => {
    await open("/tournamentTeams?f=gen9ou");
    await wrapper.get('[aria-label="Remove [Gen 9] OU"]').trigger("click");
    await flushPromises();
    // not the bare URL, which would bring the Format of the last visit back
    expect(router.currentRoute.value.query).toEqual({ f: "all" });
    expect(textOf(wrapper.get(".tt-rhead"))).toContain("All Formats");
    expect(textOf(wrapper.get(".tt-rhead"))).toContain("4 Matches · 6 Games");
    expect(textOf(wrapper)).toContain(
      "All Formats, from the 2 Tournaments that ended last",
    );
  });

  it("lists the Matches of chosen Tournaments, by Round on request", async () => {
    await open("/tournamentTeams?t=spl-xvi");
    expect(wrapper.findAll(".tt-round")).toHaveLength(0);
    expect(wrapper.findAll(".tt-match")).toHaveLength(3);

    await go({ t: "spl-xvi,ost-xx" });
    expect(textOf(wrapper.get(".tt-rhead"))).toContain("SPL XVI + OST XX");
    expect(wrapper.findAll(".tt-match")).toHaveLength(4);
  });

  it("groups a Tournament by Round, with the thread of each", async () => {
    await open("/tournamentTeams?t=spl-xvi&g=round");
    expect(textOf(wrapper.get(".tt-rhead"))).toContain("SPL XVI");
    const rounds = wrapper.findAll(".tt-round");
    expect(rounds.map((round) => round.get("h3").text())).toEqual([
      "Week 2",
      "Week 1",
    ]);
    expect(rounds[0].get("header a").attributes("href")).toBe(
      "https://www.smogon.com/forums/threads/101/",
    );
    // OST's Match is in the file, but not in this Tournament
    expect(wrapper.findAll(".tt-match")).toHaveLength(3);
  });

  it("shows the Teams of the search as text", async () => {
    await open("/tournamentTeams?f=gen9ou&tab=teams&as=text");
    const text = (wrapper.get("textarea").element as HTMLTextAreaElement).value;
    expect(text).toContain("Kingambit");
    expect(text).toContain("https://replay.pokemonshowdown.com/gen9ou-1");
  });

  it("shows the Matches of a usage row on a click, and the ones without it on Ctrl+click", async () => {
    await open("/tournamentTeams?f=gen9ou&tab=stats&st=pokemon");
    expect(textOf(wrapper)).toContain("Ctrl+click leaves out");
    const row = () =>
      wrapper
        .findAll(".tt-rowname")
        .find((button) => button.text() === "Gholdengo")!;
    await row().trigger("click", { ctrlKey: true });
    await flushPromises();
    // Matches is the default tab: the URL leaves it out
    expect(router.currentRoute.value.query.has).toBe("-Gholdengo");
    expect(router.currentRoute.value.query.tab).toBeUndefined();
  });

  it("supports Ctrl+click leave-out on single-condition rows inside PokemonFocus and keeps click hint on Combos", async () => {
    await open("/tournamentTeams?f=gen9ou&tab=stats&st=overview");
    const itemButton = wrapper.get(".tt-focus .tt-kv button.tt-rowname");
    await itemButton.trigger("click", { ctrlKey: true });
    await flushPromises();
    expect(router.currentRoute.value.query.has).toMatch(/^-(?:item|move):/);

    await open("/tournamentTeams?f=gen9ou&tab=stats&st=combos");
    expect(wrapper.text()).toContain("A click on a row shows its Matches.");
    expect(wrapper.text()).not.toContain("Ctrl+click leaves out");
  });

  it("shows a usage table in the Classic text format", async () => {
    await open("/tournamentTeams?f=gen9ou&tab=stats&st=pokemon");
    expect(wrapper.findAll("table.tt-st tbody tr").length).toBeGreaterThan(0);
    const asText = wrapper
      .findAll("button")
      .find((button) => button.text() === "Text");
    await asText!.trigger("click");
    const text = (wrapper.get("textarea").element as HTMLTextAreaElement).value;
    expect(text).toContain("| Rank | Pokemon");
    expect(text).toContain("Kingambit");
  });

  it("lists the Tournaments of the search, or of the whole index", async () => {
    await open("/tournamentTeams?f=all&tab=tournaments");
    const rows = () => wrapper.findAll(".tt-trow:not(.head)");
    expect(rows()).toHaveLength(2);
    await wrapper.get(".tt-stack input[type=checkbox]").setValue(true);
    expect(rows()).toHaveLength(3);
    expect(
      rows()
        .map((row) => row.text())
        .join(" "),
    ).toContain("Empty Cup");
  });

  it("adds a Tournament from its tab to the filter and stays there", async () => {
    await open("/tournamentTeams?f=all&tab=tournaments");
    const row = wrapper
      .findAll(".tt-trow:not(.head)")
      .find((entry) => entry.text().includes("OST XX"));
    await row!.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({
      t: "ost-xx",
      tab: "tournaments",
    });
    expect(wrapper.get(".tt-trow.on").text()).toContain("OST XX");
  });
});
