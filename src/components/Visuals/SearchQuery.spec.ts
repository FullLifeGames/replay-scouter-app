import { mount } from "@vue/test-utils";
import SearchQuery from "./SearchQuery.vue";
import { createBootstrap } from "bootstrap-vue-next";

describe("SearchQuery.vue", () => {
  test("renders the component", () => {
    const wrapper = mount(SearchQuery, {
      global: {
        plugins: [createBootstrap()],
      },
      props: { scoutingResult: {} },
    });
    expect(wrapper.exists()).toBe(true);
  });

  test('adds a search query when the "add" button is clicked', async () => {
    const wrapper = mount(SearchQuery, {
      global: {
        plugins: [createBootstrap()],
      },
      props: {
        multiple: true,
        scoutingResult: {},
      },
    });
    const addButton = wrapper.find(".queryButton");

    expect(wrapper.vm.searchQueries.length).toBe(1);

    await addButton.trigger("click");

    expect(wrapper.vm.searchQueries.length).toBe(2);
  });

  test('deletes a search query when the "delete" button is clicked', async () => {
    const wrapper = mount(SearchQuery, {
      global: {
        plugins: [createBootstrap()],
      },
      props: {
        multiple: true,
        scoutingResult: {},
      },
    });
    const addButton = wrapper.find(".queryButton");
    await addButton.trigger("click");
    expect(wrapper.vm.searchQueries.length).toBe(2);

    const deleteButton = wrapper.findAll(".queryButton").at(1);

    expect(deleteButton).toBeDefined();
    if (deleteButton) {
      await deleteButton.trigger("click");

      expect(wrapper.vm.searchQueries.length).toBe(1);
    }
  });

  test("the label belongs to the first query, and every field has its own id", async () => {
    const mountQuery = () =>
      mount(SearchQuery, {
        global: { plugins: [createBootstrap()] },
        props: { multiple: true, scoutingResult: {} },
      });
    // Classic shows a second search next to this one for some statistics
    const Both = defineComponent({
      components: { SearchQuery },
      template: `<div><SearchQuery multiple :scouting-result="{}" /><SearchQuery name="Pokemon" :scouting-result="{}" /></div>`,
    });
    const both = mount(Both, { global: { plugins: [createBootstrap()] } });
    const targets = both
      .findAll("label.fw-bold")
      .map((label) => label.attributes("for"))
      .filter((target) => target !== "sort-input");
    expect(new Set(targets).size).toBe(2);
    for (const target of targets) {
      expect(both.find(`[id="${target}"]`).element.tagName).toBe("INPUT");
    }

    const wrapper = mountQuery();
    await wrapper.find(".queryButton").trigger("click");
    const ids = wrapper
      .findAll(".b-form-tags input")
      .map((input) => input.attributes("id"));
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  test('emits the "change" event when the SortInput component changes', async () => {
    const wrapper = mount(SearchQuery, {
      global: {
        plugins: [createBootstrap()],
      },
      props: { scoutingResult: {} },
    });
    const sortInput = wrapper.findComponent({ name: "SortInput" });

    const providedChange = ["Date (Asc)"];

    await sortInput.vm.$emit("change", providedChange);

    expect(wrapper.vm.sortOptions).toEqual(providedChange);
  });
});
