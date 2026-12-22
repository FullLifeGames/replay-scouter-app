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

/** The navbar with the ways to use and read its theme menu. */
const mountNavbar = () => {
  const wrapper = mount(NavbarHeader, {
    global: { plugins: [createCustomRouter(mitt())] },
    attachTo: document.body,
  });
  const items = () => wrapper.findAll("[data-bs-theme-value]");
  return {
    wrapper,
    theme: () => document.documentElement.dataset.bsTheme,
    marked: () =>
      items()
        .filter((item) => item.classes("active"))
        .map((item) => item.text()),
    ticked: () =>
      items()
        .filter((item) => item.attributes("aria-checked") === "true")
        .map((item) => item.text()),
    pick: (value: string) =>
      wrapper.find(`[data-bs-theme-value="${value}"]`).trigger("click"),
  };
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

  it("opens what leaves the site in a new tab, and its own pages in the same one", () => {
    const { wrapper } = mountNavbar();
    const links = wrapper.findAll("a[href]").map((link) => ({
      leaves: link.attributes("href")!.startsWith("http"),
      target: link.attributes("target"),
      rel: link.attributes("rel"),
      name: link.attributes("aria-label") ?? link.text(),
    }));
    const leaving = links.filter((link) => link.leaves);
    expect(leaving.map((link) => link.name)).toEqual([
      "Analyze Replays",
      "Report Issue",
      "YouTube",
      "Twitter",
      "GitHub",
      "FullLifeGames website",
    ]);
    for (const { name, target, rel } of leaving) {
      expect({ target, rel }, name).toEqual({
        target: "_blank",
        rel: "noopener",
      });
    }
    for (const { name, target } of links.filter((link) => !link.leaves)) {
      expect(target ?? "_self", name).toBe("_self");
    }
    // PayPal is a form
    expect(wrapper.get("form").attributes()).toMatchObject({
      target: "_blank",
      rel: "noopener",
    });
    wrapper.unmount();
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

  describe("the theme menu", () => {
    it("has a name and marks the theme in use", async () => {
      const { wrapper, theme, marked, ticked, pick } = mountNavbar();
      expect(wrapper.find(".dropdown-toggle").attributes("aria-label")).toBe(
        "Toggle theme",
      );
      // nothing chosen yet: the page follows the system
      expect(marked()).toEqual(["Auto"]);

      await pick("dark");
      expect(theme()).toBe("dark");
      expect(marked()).toEqual(["Dark"]);
      expect(ticked()).toEqual(["Dark"]);
      expect(localStorage.getItem("theme")).toBe("dark");

      await pick("light");
      expect(theme()).toBe("light");
      expect(marked()).toEqual(["Light"]);
      wrapper.unmount();

      const next = mountNavbar();
      expect(next.marked()).toEqual(["Light"]);
      next.wrapper.unmount();
    });

    it("follows the system only while Auto is chosen", async () => {
      let systemIsDark = false;
      const listeners = new Set<() => void>();
      vi.stubGlobal("matchMedia", () => ({
        get matches() {
          return systemIsDark;
        },
        addEventListener: (_: string, listener: () => void) =>
          listeners.add(listener),
        removeEventListener: (_: string, listener: () => void) =>
          listeners.delete(listener),
      }));
      const switchSystem = (dark: boolean) => {
        systemIsDark = dark;
        for (const listener of listeners) listener();
      };
      const { wrapper, theme, pick } = mountNavbar();
      expect(theme()).toBe("light");
      switchSystem(true);
      expect(theme()).toBe("dark");

      await pick("light");
      switchSystem(false);
      switchSystem(true);
      expect(theme()).toBe("light");

      await pick("auto");
      expect(theme()).toBe("dark");
      wrapper.unmount();
    });
  });

  it("opens the Classic view for a visitor who chose it", async () => {
    rememberViewChoice("classic");
    expect(await followScouterLink()).toEqual({
      path: "/",
      active: true,
    });
  });
});
