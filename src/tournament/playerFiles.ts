/**
 * Loads one Player's Matches out of the Format files, in a Web Worker where there is one. Without it (in
 * the specs) the files are read here.
 */
import { formatPath, matchesUrl, readFile, type MatchesFile } from "./files";
import { playerPart } from "./playerPart";
import type { PartRequest, PartResponse } from "./playerWorker";

interface Waiting {
  resolve: (part: MatchesFile) => void;
  reject: (error: Error) => void;
}

const readHere = async (path: string, player: string) =>
  playerPart(await readFile<MatchesFile>(path), player);

export const createPlayerFiles = () => {
  let worker: Worker | null = null;
  let nextId = 0;
  const waiting = new Map<number, Waiting>();
  const parts = new Map<string, Promise<MatchesFile>>();

  const stop = (reason: string) => {
    worker?.terminate();
    worker = null;
    for (const { reject } of waiting.values()) {
      reject(new Error(reason));
    }
    waiting.clear();
  };

  const start = () => {
    // eslint-disable-next-line unicorn/relative-url-style -- Vite requires a leading "./" to bundle module workers
    const started = new Worker(new URL("./playerWorker.ts", import.meta.url), {
      type: "module",
    });
    started.addEventListener(
      "message",
      ({ data }: MessageEvent<PartResponse>) => {
        const job = waiting.get(data.id);
        waiting.delete(data.id);
        if (data.part) {
          job?.resolve(data.part);
        } else {
          job?.reject(new Error(data.error));
        }
      },
    );
    started.addEventListener("error", () =>
      stop("the background worker failed"),
    );
    return started;
  };

  const read = (path: string, player: string) => {
    if (typeof Worker === "undefined") {
      return readHere(path, player);
    }
    worker ??= start();
    const message: PartRequest = {
      id: ++nextId,
      base: new URL(matchesUrl, globalThis.location.href).href,
      path,
      player,
    };
    const answer = new Promise<MatchesFile>((resolve, reject) => {
      waiting.set(message.id, { resolve, reject });
    });
    worker.postMessage(message);
    return answer;
  };

  return {
    /** The Player's Matches of a Format; asked for once, a failed request is forgotten. */
    load: (format: string, player: string) => {
      const key = `${player}|${format}`;
      let part = parts.get(key);
      if (!part) {
        part = read(formatPath(format), player);
        parts.set(key, part);
        part.catch(() => parts.delete(key));
      }
      return part;
    },
    dispose: () => stop("the page was left"),
  };
};
