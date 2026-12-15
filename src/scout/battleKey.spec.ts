import { logs } from "./testData";
import { battleKey } from "./useScout";

describe("what tells one battle from another", () => {
  const log = logs["gen9ou-2661677128"].log;

  it("is the same for a battle saved twice, line endings and all", () => {
    expect(battleKey(log.replaceAll("\n", "\r\n"))).toBe(battleKey(log));
    // a replay file's chat and timer lines do not make another battle
    expect(battleKey(`${log}\n|c|☆someone|gg\n|t:|1999999999`)).toBe(
      battleKey(log),
    );
  });

  it("differs between battles", () => {
    expect(battleKey(log)).not.toBe(
      battleKey(logs["smogtours-gen4ou-973490"].log),
    );
  });

  it("falls back to the whole log when it has no start time", () => {
    const untimed = "|player|p1|Alice|\n|player|p2|Bob|\n|tier|[Gen 9] OU\n";
    expect(battleKey(untimed)).toBe(battleKey(`${untimed}\r\n`));
    expect(battleKey(untimed)).not.toBe(
      battleKey(untimed.replace("Bob", "Carol")),
    );
  });
});
