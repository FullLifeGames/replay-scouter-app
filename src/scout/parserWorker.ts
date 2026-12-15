/**
 * Web Worker that runs `@fulllifegames/replay-scout`'s `readGame` off the main thread so parsing
 * hundreds of Showdown replay logs never drops UI frames.
 */
import { readGame, type ScoutGame } from "@fulllifegames/replay-scout";

interface ParseRequest {
  id: number;
  log: string;
}

interface ParseResponse {
  id: number;
  game?: ScoutGame;
  error?: string;
}

const workerScope = globalThis as unknown as {
  addEventListener: (
    type: "message",
    listener: (event: MessageEvent<ParseRequest>) => void,
  ) => void;
  postMessage: (message: ParseResponse) => void;
};

workerScope.addEventListener("message", (event: MessageEvent<ParseRequest>) => {
  const { id, log } = event.data;
  try {
    workerScope.postMessage({ id, game: readGame(log) });
  } catch (error) {
    workerScope.postMessage({
      id,
      error: error instanceof Error ? error.message : String(error),
    });
  }
});
