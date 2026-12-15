import { mount } from "@vue/test-utils";
import { buildTeam } from "@/tournament/model";
import TeamIcons from "./TeamIcons.vue";

describe("TeamIcons.vue", () => {
  it("renders held item icons instead of lead badges and includes items in tooltips", () => {
    const team = buildTeam([
      {
        name: "Kyurem",
        item: "Heavy-Duty Boots",
        ability: null,
        tera: null,
        moves: [],
        lead: true,
        otherNames: [],
      },
      {
        name: "Slowking-Galar",
        item: "Leftovers | Heavy-Duty Boots",
        ability: null,
        tera: null,
        moves: [],
        lead: true,
        otherNames: [],
      },
      {
        name: "Corviknight",
        item: null,
        ability: null,
        tera: null,
        moves: [],
        lead: false,
        otherNames: [],
      },
      {
        name: "Ting-Lu",
        item: "None",
        ability: null,
        tera: null,
        moves: [],
        lead: false,
        otherNames: [],
      },
    ]);

    const wrapper = mount(TeamIcons, {
      props: {
        team,
        tera: { pokemon: "Kyurem", type: "Normal", turn: 4 },
      },
    });

    expect(wrapper.find(".tt-team").classes()).toContain("has-items");
    expect(wrapper.findAll(".tt-pi-item")).toHaveLength(2);
    expect(wrapper.find(".tt-pi-badge").exists()).toBe(false);

    const wraps = wrapper.findAll(".tt-pi-wrap");
    expect(wraps[0].attributes("title")).toBe(
      "Kyurem @ Heavy-Duty Boots · Tera Normal",
    );
    expect(wraps[1].attributes("title")).toBe(
      "Slowking-Galar @ Leftovers or Heavy-Duty Boots",
    );
    expect(wraps[2].attributes("title")).toBe("Corviknight");
    expect(wraps[3].attributes("title")).toBe("Ting-Lu");
  });

  it("omits has-items class when no Pokemon has a known item", () => {
    const team = buildTeam([
      {
        name: "Pikachu",
        item: null,
        ability: null,
        tera: null,
        moves: [],
        lead: true,
        otherNames: [],
      },
    ]);

    const wrapper = mount(TeamIcons, {
      props: { team },
    });

    expect(wrapper.find(".tt-team").classes()).not.toContain("has-items");
    expect(wrapper.findAll(".tt-pi-item")).toHaveLength(0);
  });
});
