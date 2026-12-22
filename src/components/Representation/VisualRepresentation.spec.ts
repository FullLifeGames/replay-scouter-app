import { mount } from "@vue/test-utils";
import VisualRepresentation from "./VisualRepresentation.vue";

describe("VisualRepresentation.vue", () => {
  const dummyTeams = [
    {
      pokemon: [{ name: "pikachu" }, { name: "charmander" }],
    },
    {
      pokemon: [{ name: "squirtle" }, { name: "bulbasaur" }],
    },
  ];

  const dummyOutputTeams = ["Team1", "Team2"];

  it("renders the correct number of accordion-items", () => {
    const wrapper = mount(VisualRepresentation, {
      props: {
        scoutingResult: null,
        teams: dummyTeams,
        outputTeams: dummyOutputTeams,
      },
    });
    expect(wrapper.findAll(".accordion-item").length).toBe(dummyTeams.length);
  });

  it("builds the text of a team when it is opened", async () => {
    const wrapper = mount(VisualRepresentation, {
      // the item puts its content in once its opening animation runs
      global: { stubs: { transition: false } },
      props: {
        scoutingResult: null,
        teams: dummyTeams,
        outputTeams: dummyOutputTeams,
      },
    });
    expect(wrapper.findAll("pre")).toHaveLength(0);

    await wrapper.findAll(".accordion-button")[1].trigger("click");
    await vi.waitFor(() =>
      expect(wrapper.findAll("pre").map((text) => text.text())).toEqual([
        "Team2",
      ]),
    );
  });
});
