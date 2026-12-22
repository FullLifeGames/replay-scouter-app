import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import mitt from "mitt";
import type { ComponentCustomProperties } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";
import { resetDumpCache } from "@/dump/dump";
import { routes } from "@/router";
import type { SmogonDumpResult } from "@/types/smogonDumpResult";
import SmogonDump from "./SmogonDump.vue";

const samplePaste = `Kingambit @ Leftovers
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
- Headlong Rush
- Ice Spinner
- Rapid Spin
- Stealth Rock

Gholdengo @ Air Balloon
Ability: Good as Gold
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

const sampleDump: SmogonDumpResult[] = [
  {
    TeamString: samplePaste,
    Likes: 35,
    PostDate: "2026-03-10",
    URL: "https://www.smogon.com/forums/threads/123/",
    PostedBy: "Alice",
    TeamTitle: "Balance",
    TeamTier: "OU",
    TeamLineUp: null,
    TeamTag: "Balance",
    RMT: true,
    Definition: "gen9ou",
    Koeffizient: 6.4,
  },
];

const answer = (url: string) => {
  if (url.endsWith("list.php")) {
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve([
          "gen9championsou.json",
          "gen9championsuu.json",
          "gen9ou.json",
          "gen8ou.json",
        ]),
    });
  }
  return Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve(sampleDump),
  });
};

const textOf = (wrapper: { text: () => string }) =>
  wrapper.text().replaceAll(/\s+/g, " ");

describe("the Smogon Team Dump page", () => {
  let router: Router;
  let wrapper: VueWrapper;

  const open = async (path: string) => {
    router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(path);
    await router.isReady();
    wrapper = mount(SmogonDump, {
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
    await flushPromises();
  };

  beforeEach(() => {
    resetDumpCache();
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn(answer));
  });

  afterEach(() => {
    wrapper.unmount();
    vi.unstubAllGlobals();
  });

  describe("left while its list still loads", () => {
    let listArrives: (() => void) | undefined;
    beforeEach(async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: string) => {
          if (String(input).includes("list.php")) {
            await new Promise<void>((resolve) => (listArrives = resolve));
          }
          return answer(input);
        }),
      );
      await open("/smogonDump");
    });

    it("doesn't call back a visitor whose next page is loading", async () => {
      let pageArrives: (() => void) | undefined;
      router.addRoute({
        path: "/next",
        component: () =>
          new Promise((resolve) => {
            pageArrives = () => resolve({ template: "<p />" });
          }),
      });
      const click = router.push("/next");
      await flushPromises();
      listArrives?.();
      await flushPromises();
      pageArrives?.();
      await click;
      expect(router.currentRoute.value.fullPath).toBe("/next");
    });

    it("leaves the next page's address alone", async () => {
      const next = { template: "<p />" };
      router.addRoute({ path: "/next", component: next });
      await router.push("/next");
      // the router goes back to its start when its last app unmounts
      const dumpPage = wrapper;
      wrapper = mount(next, { global: { plugins: [router] } });
      dumpPage.unmount();
      listArrives?.();
      await flushPromises();
      expect(router.currentRoute.value.fullPath).toBe("/next");
    });
  });

  it("loads Teams by default, expands complete EV/Nature sets, and hides Win % in Stats", async () => {
    await open("/smogonDump");
    expect(router.currentRoute.value.query.d).toBe("gen9ou.json");
    expect(textOf(wrapper)).toContain("Champions OU");
    expect(textOf(wrapper)).toContain("Champions UU");
    expect(wrapper.findAll(".tt-teamrow")).toHaveLength(1);
    expect(textOf(wrapper.get(".tt-teamrow"))).toContain("6.4 score");
    expect(textOf(wrapper.get(".tt-teamrow"))).toContain("35 likes");
    expect(textOf(wrapper.get(".tt-teamrow"))).toContain("Alice");

    await wrapper.get(".tt-teamhead").trigger("click");
    expect(textOf(wrapper.get(".tt-teambody"))).toContain("Adamant Nature");
    expect(textOf(wrapper.get(".tt-teambody"))).toContain(
      "252 HP / 252 Atk / 4 SpD",
    );

    const statsTab = wrapper
      .findAll('[role="tab"]')
      .find((entry) => entry.text().startsWith("Stats"))!;
    await statsTab.trigger("click");
    await flushPromises();
    expect(textOf(wrapper)).toContain("Show its Teams →");
    expect(textOf(wrapper)).not.toContain("By win %");
  });
});
