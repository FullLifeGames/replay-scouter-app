import { flushPromises, mount } from "@vue/test-utils";
import mitt from "mitt";
import createCustomRouter from "@/router";
import { rememberViewChoice } from "@/scout/search";
import NavbarHeader from "./NavbarHeader.vue";

/** Follows the navbar's "Replay Scouter" link the way the browser does: to its address, through the router. */
const followScouterLink = async () => {
  const router = createCustomRouter(mitt());
  await router.push("/tournamentTeams");
  await router.isReady();
  const wrapper = mount(NavbarHeader, { global: { plugins: [router] } });
  const link = wrapper
    .findAll("a")
    .find((anchor) => anchor.text() === "Replay Scouter")!;
  await router.push(link.attributes("href")!.replace(/^#/, ""));
  await flushPromises();
  // read before unmounting: the router goes back to its start when its last app unmounts
  const result = {
    path: router.currentRoute.value.path,
    active: link.classes().includes("active"),
  };
  wrapper.unmount();
  return result;
};

// following the link loads the Scouter page the first time, which can take seconds on a slow machine
describe("the navbar", { timeout: 20_000 }, () => {
  beforeEach(() => {
    localStorage.clear();
    // the theme menu places itself with ResizeObserver and reads the system theme: jsdom has neither
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens the new Replay Scouter by default", async () => {
    expect(await followScouterLink()).toEqual({
      path: "/replayScouter",
      active: true,
    });
  });

  it("goes through the router: one entry in the browser's history, so Back returns", async () => {
    const router = createCustomRouter(mitt());
    await router.push("/tournamentTeams");
    await router.isReady();
    const wrapper = mount(NavbarHeader, { global: { plugins: [router] } });
    for (const name of ["Replay Scouter", "Showdown Companion"]) {
      await wrapper
        .findAll("a")
        .find((anchor) => anchor.text() === name)!
        .trigger("click");
      await flushPromises();
      expect(router.currentRoute.value.path).toBe("/replayScouter");
      router.back();
      await vi.waitFor(() =>
        expect(router.currentRoute.value.path).toBe("/tournamentTeams"),
      );
    }
    wrapper.unmount();
  });

  it("links to a new issue in a tab of its own", () => {
    const wrapper = mount(NavbarHeader, {
      global: { plugins: [createCustomRouter(mitt())] },
    });
    const link = wrapper
      .findAll("a")
      .find((anchor) => anchor.text() === "Report Issue")!;
    expect(link.attributes()).toMatchObject({
      href: "https://github.com/FullLifeGames/replay-scouter-app/issues/new",
      target: "_blank",
      rel: "noopener",
    });
    wrapper.unmount();
  });

  it("opens the Classic view for a visitor who chose it", async () => {
    rememberViewChoice("classic");
    expect(await followScouterLink()).toEqual({
      path: "/",
      active: true,
    });
  });
});
