import { mount } from "@vue/test-utils";
import StatisticsText from "./StatisticsText.vue";

const lines = (count: number) =>
  Array.from({ length: count }, (_, index) => `line ${index}`).join("\n");

describe("StatisticsText", () => {
  it("is as high as its text, up to 53 lines", async () => {
    const wrapper = mount(StatisticsText, { props: { text: lines(7) } });
    const rows = () => wrapper.find("textarea").attributes("rows");
    expect(rows()).toBe("7");

    // the text changes with the filters above it
    await wrapper.setProps({ text: lines(20) });
    expect(rows()).toBe("20");
    await wrapper.setProps({ text: lines(400) });
    expect(rows()).toBe("53");
  });

  it("counts the lines, not the break after the last one", () => {
    const wrapper = mount(StatisticsText, { props: { text: "one\ntwo\n" } });
    expect(wrapper.find("textarea").attributes("rows")).toBe("2");
  });

  it("shows no box without a text", () => {
    const wrapper = mount(StatisticsText, { props: { text: "" } });
    expect(wrapper.find("textarea").exists()).toBe(false);
  });
});
