/**
 * Web Worker that reads the Format files for one Player. A file holds every Match of its Format, up to 8 MB
 * of JSON: read here, it neither blocks the page nor stays in its memory.
 */
import { readFile, type MatchesFile } from "./files";
import { playerPart } from "./playerPart";

export interface PartRequest {
  id: number;
  /** The address of Matches/, complete: a worker has an address of its own. */
  base: string;
  path: string;
  player: string;
}

export interface PartResponse {
  id: number;
  part?: MatchesFile;
  error?: string;
}

const workerScope = globalThis as unknown as {
  addEventListener: (
    type: "message",
    listener: (event: MessageEvent<PartRequest>) => void,
  ) => void;
  postMessage: (message: PartResponse) => void;
};

workerScope.addEventListener("message", (event) => {
  const { id, base, path, player } = event.data;
  void (async () => {
    try {
      const file = await readFile<MatchesFile>(path, base);
      workerScope.postMessage({ id, part: playerPart(file, player) });
    } catch (error) {
      workerScope.postMessage({
        id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  })();
});
