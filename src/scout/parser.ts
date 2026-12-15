/**
 * Parses Showdown logs via a dedicated Web Worker when running in the browser, falling back
 * directly to `readGame` in test / non-Worker environments.
 */
import { readGame, type ScoutGame } from "@fulllifegames/replay-scout";

export type ReplayParser = (log: string) => Promise<ScoutGame>;

interface PendingJob {
  resolve: (game: ScoutGame) => void;
  reject: (error: Error) => void;
}

export const createReplayParser = (): {
  parse: ReplayParser;
  dispose: () => void;
} => {
  if (typeof Worker === "undefined") {
    return {
      parse: async (log: string) => readGame(log),
      dispose: () => {},
    };
  }

  let worker: Worker | null = null;
  let nextId = 0;
  const pending = new Map<number, PendingJob>();

  const ensureWorker = () => {
    if (worker) {
      return worker;
    }
    try {
      // eslint-disable-next-line unicorn/relative-url-style -- Vite requires a leading "./" to bundle module workers
      worker = new Worker(new URL("./parserWorker.ts", import.meta.url), {
        type: "module",
      });
      worker.addEventListener(
        "message",
        (
          event: MessageEvent<{ id: number; game?: ScoutGame; error?: string }>,
        ) => {
          const job = pending.get(event.data.id);
          if (!job) {
            return;
          }
          pending.delete(event.data.id);
          if (event.data.error !== undefined || !event.data.game) {
            job.reject(
              new Error(event.data.error ?? "Replay could not be parsed"),
            );
          } else {
            job.resolve(event.data.game);
          }
        },
      );
      worker.addEventListener("error", () => {
        for (const job of pending.values()) {
          job.reject(new Error("Replay parser worker failed"));
        }
        pending.clear();
        worker?.terminate();
        worker = null;
      });
      return worker;
    } catch {
      return null;
    }
  };

  return {
    parse: (log: string) => {
      const instance = ensureWorker();
      if (!instance) {
        return Promise.resolve(readGame(log));
      }
      const id = ++nextId;
      return new Promise<ScoutGame>((resolve, reject) => {
        pending.set(id, { resolve, reject });
        instance.postMessage({ id, log });
      });
    },
    dispose: () => {
      for (const job of pending.values()) {
        job.reject(new Error("Replay parser disposed"));
      }
      pending.clear();
      worker?.terminate();
      worker = null;
    },
  };
};
