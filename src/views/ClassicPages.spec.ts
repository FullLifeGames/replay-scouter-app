import { mount } from "@vue/test-utils";
import mitt from "mitt";
import { createMemoryHistory, createRouter } from "vue-router";
import { routes } from "@/router";
import HomePage from "./HomePage.vue";
import SmogonDumpClassicPage from "./SmogonDumpClassicPage.vue";
import TournamentsPage from "./TournamentsPage.vue";

describe("a Classic page", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => [] })),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["Replay Scouter", HomePage, "/scouter", "/replayScouter"],
    ["Tournament Teams", TournamentsPage, "/tournaments", "/tournamentTeams"],
    [
      "Smogon Team Dump",
      SmogonDumpClassicPage,
      "/smogonDumpClassic",
      "/smogonDump",
    ],
  ])("links to the new %s", async (name, page, classic, target) => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(classic);
    const wrapper = mount(page, {
      global: {
        plugins: [router],
        config: { globalProperties: { emitter: mitt() } as never },
      },
    });
    const link = wrapper
      .findAll("a")
      .find((anchor) => anchor.text().endsWith(`the new ${name}`));
    expect(link?.attributes("href")).toBe(target);
    wrapper.unmount();
  });
});
