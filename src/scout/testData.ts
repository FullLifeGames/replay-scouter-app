/** Real replays for the scout specs, read by the reader the page uses (see fixtures/README.md). */
import { readGame } from "@fulllifegames/replay-scout";
import gen4ouLog from "./fixtures/smogtours-gen4ou-973490.log?raw";
import gen9ouLog from "./fixtures/gen9ou-2661677128.log?raw";
import vgcLog from "./fixtures/gen9vgc2026regf-2527416362.log?raw";
import type { ReplayFile } from "./showdown";
import type { ReadReplay } from "./store";

export const logs = {
  "smogtours-gen4ou-973490": {
    log: gen4ouLog,
    format: "[Gen 4] OU",
    formatid: "gen4ou",
    players: ["starmaster", "Morgane & Kadabra"],
  },
  "gen9ou-2661677128": {
    log: gen9ouLog,
    format: "[Gen 9] OU",
    formatid: "gen9ou",
    players: ["Histriman", "hylyght"],
  },
  "gen9vgc2026regf-2527416362": {
    log: vgcLog,
    format: "[Gen 9] VGC 2026 Reg F",
    formatid: "gen9vgc2026regf",
    players: ["3-0boyzSH33SH", "neebieplayersea"],
  },
};

export type Fixture = keyof typeof logs;

/** A fixture as the site serves it, under another id and time where a spec needs several. */
export const replayFile = (
  fixture: Fixture,
  id: string = fixture,
  time = 1_790_000_000,
): ReplayFile => ({
  id,
  format: logs[fixture].format,
  formatid: logs[fixture].formatid,
  players: logs[fixture].players,
  log: logs[fixture].log,
  uploadtime: time,
  views: "12",
  rating: null,
  private: 0,
  password: null,
});

/** A fixture as the reader read it. */
export const readFixture = (
  fixture: Fixture,
  id: string = fixture,
  time = 1_790_000_000,
): ReadReplay => ({
  id,
  formatId: logs[fixture].formatid,
  formatName: logs[fixture].format,
  time,
  views: 12,
  game: readGame(logs[fixture].log),
});
