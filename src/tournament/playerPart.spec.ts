import { createPool, decodeMatches } from "./model";
import { playerPart } from "./playerPart";
import { involves } from "./query";
import { directory, gen8ouFile, gen9ouFile, now } from "./testData";

describe("the part of a file one Player's Matches need", () => {
  it.each(["alice", "bob", "carol", "dave"])(
    "holds the Matches of %s just as the whole file does",
    (player) => {
      for (const file of [gen9ouFile, gen8ouFile]) {
        const whole = decodeMatches(file, directory, createPool(now)).filter(
          (match) => involves(match, player),
        );
        const part = decodeMatches(
          playerPart(file, player),
          directory,
          createPool(now),
        );
        expect(part).toEqual(whole);
      }
    },
  );

  it("leaves everything else behind", () => {
    const part = playerPart(gen9ouFile, "dave");
    expect(part.matches).toHaveLength(1);
    expect(part.games.map(([id]) => id)).toEqual(["gen9ou-4"]);
    expect(part.players.map(([key]) => key).sort()).toEqual(["carol", "dave"]);
    expect(part.teams).toHaveLength(2);
    expect(playerPart(gen9ouFile, "nobody").matches).toEqual([]);
    // the file itself may be shown to someone else
    expect(gen9ouFile.games[3][6]).toBe(2);
  });
});
