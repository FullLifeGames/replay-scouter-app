/**
 * Showdown's replay site, read from the browser: its search pages and the replays themselves. The site
 * answers any origin, so no server of ours is involved. Downloads run at most four at a time, and all of
 * them wait when the site says it is asked too often.
 */

import { replayIdOf } from "@/tournament/filter";

export const replayHost = "https://replay.pokemonshowdown.com";

/** One entry of a search page. */
export interface SearchEntry {
  id: string;
  /** The Format's name, "[Gen 9] OU". */
  format: string;
  uploadtime: number;
  players: string[];
  rating: number | null;
  private: number;
  password: string | null;
}

/** A replay as the site sends it. */
export interface ReplayFile {
  id: string;
  format: string;
  formatid: string;
  players: string[];
  log: string;
  uploadtime: number;
  /** The site sends it as text. */
  views: string | number;
  rating: number | null;
  private: number;
  password: string | null;
}

/** A search page holds this many entries; one more means there are older ones. */
export const searchPageSize = 50;

export interface SearchQuery {
  user?: string;
  format?: string;
  /** Only replays uploaded before this time, in Unix seconds. */
  before?: number;
}

export const searchUrl = (query: SearchQuery) => {
  const parameters = new URLSearchParams();
  if (query.user) {
    parameters.set("user", query.user);
  }
  if (query.format) {
    parameters.set("format", query.format);
  }
  if (query.before !== undefined) {
    parameters.set("before", String(query.before));
  }
  return `${replayHost}/search.json?${parameters.toString()}`;
};

/** The JSON of a replay; the id of a private replay carries its password ("gen9ou-123-abcpw"). */
export const replayJsonUrl = (id: string) => `${replayHost}/${id}.json`;

/** Every replay in a pasted text: links, or bare ids separated by spaces, commas or lines. */
export const replayIdsIn = (text: string): string[] => [
  ...new Set(
    text
      .split(/[\s,;]+/)
      .map((part) => replayIdOf(part))
      .filter((id): id is string => id !== null),
  ),
];

export type Fetch = (
  url: string,
  init?: { signal?: AbortSignal },
) => Promise<Pick<Response, "status" | "ok" | "json">>;

export class ShowdownError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ShowdownError";
  }
}

export interface DownloaderOptions {
  fetch: Fetch;
  /** Downloads at once. */
  concurrency?: number;
  /** How long all downloads wait after the site said "too many requests", in milliseconds; doubled on each repeat. */
  pause?: number;
  /** Tries of one download before it fails. */
  attempts?: number;
  now?: () => number;
  wait?: (milliseconds: number, signal?: AbortSignal) => Promise<void>;
  /** Told when the downloads start or stop waiting. */
  onPause?: (until: number | null) => void;
}

const abortError = () =>
  new DOMException("The search was stopped", "AbortError");

export const sleep = (milliseconds: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, milliseconds);
    const stop = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal?.addEventListener("abort", stop, { once: true });
  });

export const isAbort = (error: unknown) =>
  error instanceof DOMException && error.name === "AbortError";

export interface Downloader {
  /** The JSON at the link; null when the site has nothing there (404). */
  json: <T>(url: string, signal?: AbortSignal) => Promise<T | null>;
}

/** Downloads JSON from the site, `concurrency` at a time, waiting when the site asks for it. */
export const createDownloader = ({
  fetch,
  concurrency = 4,
  pause = 5000,
  attempts = 6,
  now = Date.now,
  wait = sleep,
  onPause,
}: DownloaderOptions): Downloader => {
  let active = 0;
  const queue: (() => void)[] = [];
  let pausedUntil = 0;

  const acquire = async () => {
    if (active < concurrency) {
      active++;
      return;
    }
    await new Promise<void>((resolve) => queue.push(resolve));
  };
  const release = () => {
    const next = queue.shift();
    if (next) {
      next();
    } else {
      active--;
    }
  };

  const json = async <T>(url: string, signal?: AbortSignal) => {
    await acquire();
    try {
      for (let attempt = 1; ; attempt++) {
        const waiting = pausedUntil - now();
        if (waiting > 0) {
          await wait(waiting, signal);
          onPause?.(null);
        }
        signal?.throwIfAborted();
        const response = await fetch(url, { signal });
        if (response.status === 404) {
          return null;
        }
        if (response.ok) {
          return (await response.json()) as T;
        }
        const busy = response.status === 429 || response.status >= 500;
        if (!busy || attempt >= attempts) {
          throw new ShowdownError(
            `Showdown answered ${response.status} for ${url}`,
            response.status,
          );
        }
        pausedUntil = Math.max(
          pausedUntil,
          now() + pause * 2 ** Math.min(attempt - 1, 4),
        );
        onPause?.(pausedUntil);
      }
    } finally {
      release();
    }
  };

  return { json };
};
