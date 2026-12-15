import { allowsTera } from "./formats";

describe("Terastallization by Format", () => {
  it("is allowed in Gen 9 unless the Format bans it or knows none", () => {
    expect(allowsTera("gen9ou")).toBe(true);
    expect(allowsTera("gen9vgc2025regi")).toBe(true);
    // the Terastal Clause
    expect(allowsTera("gen9nationaldex")).toBe(false);
    expect(allowsTera("gen9monotype")).toBe(false);
    // Champions has no Tera
    expect(allowsTera("gen9championsou")).toBe(false);
    expect(allowsTera("gen9championsvgc2026regmb")).toBe(false);
    expect(allowsTera("gen8ou")).toBe(false);
  });

  it("goes by the generation for a Format Showdown no longer lists", () => {
    expect(allowsTera("gen9vgc2023regulatione")).toBe(true);
    expect(allowsTera("gen8vgc2020")).toBe(false);
  });
});
