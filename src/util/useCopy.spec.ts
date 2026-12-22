import { flushPromises, mount } from "@vue/test-utils";
import { useCopy } from "./useCopy";

const Buttons = defineComponent({
  setup: () => useCopy(),
  template: `
    <button @click="copy('a', 'Team A')">{{ copyLabel("a", "Copy team") }}</button>
    <button @click="copy('b', 'Team B')">{{ copyLabel("b", "Copy") }}</button>
  `,
});

const useClipboard = (clipboard?: Pick<Clipboard, "writeText">) =>
  vi.stubGlobal("navigator", { clipboard });
const labels = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll("button").map((button) => button.text());

describe("a Copy button", () => {
  const writeText = vi.fn<Clipboard["writeText"]>();

  beforeEach(() => {
    vi.useFakeTimers();
    writeText.mockReset().mockResolvedValue();
    useClipboard({ writeText });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("says so once the text is copied, and only for a moment", async () => {
    const wrapper = mount(Buttons);
    await wrapper.findAll("button")[0].trigger("click");
    await flushPromises();
    expect(writeText).toHaveBeenCalledExactlyOnceWith("Team A");
    expect(labels(wrapper)).toEqual(["Copied ✓", "Copy"]);

    await wrapper.findAll("button")[1].trigger("click");
    await flushPromises();
    expect(labels(wrapper)).toEqual(["Copy team", "Copied ✓"]);

    await vi.advanceTimersByTimeAsync(2000);
    expect(labels(wrapper)).toEqual(["Copy team", "Copy"]);
  });

  it("doesn't claim a copy the browser refused", async () => {
    writeText.mockRejectedValue(new DOMException("", "NotAllowedError"));
    const wrapper = mount(Buttons);
    await wrapper.findAll("button")[0].trigger("click");
    await flushPromises();
    expect(labels(wrapper)).toEqual(["Copy failed", "Copy"]);
  });

  it("doesn't claim a copy without HTTPS, where there is no clipboard", async () => {
    useClipboard();
    const wrapper = mount(Buttons);
    await wrapper.findAll("button")[0].trigger("click");
    await flushPromises();
    expect(labels(wrapper)).toEqual(["Copy failed", "Copy"]);
  });
});
