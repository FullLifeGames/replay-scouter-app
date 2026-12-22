import { flushPromises } from "@vue/test-utils";
import mitt from "mitt";
import createCustomRouter, { routes } from "@/router";

describe("the router", () => {
  it("loads every page when it is opened, not with the first one", () => {
    const pages = routes.filter((route) => route.component);
    expect(pages.length).toBeGreaterThan(5);
    for (const { path, component } of pages) {
      // a page that comes with the app is an object, one that is loaded on demand a function
      expect(typeof component, path).toBe("function");
    }
  });

  describe("when a page's file is gone, as after a deployment", () => {
    const location = { hash: "", reload: vi.fn() };
    const emitter = mitt();
    const loaded = vi.fn();
    emitter.on("asyncComponentLoaded", loaded);

    const openMissingPage = async () => {
      const router = createCustomRouter(emitter);
      router.addRoute({
        path: "/gone",
        component: () => Promise.reject(new TypeError("Failed to fetch")),
      });
      await router.push("/gone?player=abc").catch(() => {});
      await flushPromises();
    };

    beforeEach(() => {
      sessionStorage.clear();
      location.hash = "";
      location.reload.mockClear();
      loaded.mockClear();
      vi.stubGlobal("location", location);
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.spyOn(console, "warn").mockImplementation(() => {});
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it("loads the new version at the page that was asked for", async () => {
      await openMissingPage();
      expect(location.hash).toBe("/gone?player=abc");
      expect(location.reload).toHaveBeenCalledOnce();
    });

    it("doesn't reload over and over when that doesn't help", async () => {
      await openMissingPage();
      await openMissingPage();
      expect(location.reload).toHaveBeenCalledOnce();
      // the loading bar stops either way
      expect(loaded).toHaveBeenCalled();
    });
  });
});
