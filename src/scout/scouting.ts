/**
 * One search on Showdown: its search pages, newest first across every name and Format asked for, and
 * the replays behind them, read with `@fulllifegames/replay-scout`. Replays read before come from the
 * store; the rest are downloaded, four at a time.
 */
import { readGame, type ScoutGame } from "@fulllifegames/replay-scout";
import { toId } from "@/tournament/model";
import type { ReplayParser } from "./parser";
import type { Search } from "./search";
import {
  isAbort,
  replayJsonUrl,
  searchPageSize,
  searchUrl,
  type Downloader,
  type ReplayFile,
  type SearchEntry,
  type SearchQuery,
} from "./showdown";
import type { ReadReplay, ReplayStore } from "./store";

/** Replays one page of results reads: the newest 200 first, then 200 older ones each time. */
export const pageSize = 200;

interface Stream {
  query: SearchQuery;
  waiting: SearchEntry[];
  done: boolean;
}

/** The searches a search sends to Showdown: each name in each Format, a name alone, or a Format alone. */
export const queriesOf = (search: Search): SearchQuery[] => {
  const names = search.names.map((name) => toId(name)).filter(Boolean);
  if (names.length === 0) {
    return search.formats.map((format) => ({ format }));
  }
  return names.flatMap((user) =>
    search.formats.length > 0
      ? search.formats.map((format) => ({ user, format }))
      : [{ user }],
  );
};

/** The first second of a day, in Unix seconds. */
const startOf = (date: string) => Date.parse(`${date}T00:00:00Z`) / 1000;

export interface Progress {
  /** Replays this page of results reads. */
  asked: number;
  /** Of those, read so far: from the store or downloaded. */
  read: number;
  /** Of those, downloaded. */
  downloaded: number;
  /** Replays the reader could not read, or the site no longer has. */
  failed: number;
}

export interface Scouting {
  /**
   * Reads the next `count` replays, newest first, and hands each over as soon as it is read. Resolves
   * with the number read; stops early when the signal aborts.
   */
  next: (
    count: number,
    onReplay: (replay: ReadReplay, pasted: boolean) => void,
    onProgress: (progress: Progress) => void,
    signal?: AbortSignal,
  ) => Promise<number>;
  /** Whether Showdown has older replays for this search. */
  more: () => boolean;
}

export const readReplay = (
  file: ReplayFile,
  id: string,
  parsedGame?: ScoutGame,
): ReadReplay => ({
  id,
  formatId: file.formatid,
  formatName: file.format,
  time: file.uploadtime,
  views: Number(file.views) || 0,
  rating: file.rating ?? null,
  game: parsedGame ?? readGame(file.log),
});

export const createScouting = (
  search: Search,
  downloader: Downloader,
  store: ReplayStore,
  parse?: ReplayParser,
): Scouting => {
  const until =
    search.until === "" ? undefined : startOf(search.until) + 86_400;
  const since = search.since === "" ? 0 : startOf(search.since);
  const invertedDates = until !== undefined && since >= until;
  const streams: Stream[] = invertedDates
    ? []
    : queriesOf(search).map((query) => ({
        query: until === undefined ? query : { ...query, before: until },
        waiting: [],
        done: false,
      }));
  const taken = new Set<string>(search.replays);
  let pasted = [...new Set(search.replays)];

  const fill = async (stream: Stream, signal?: AbortSignal) => {
    const page =
      (await downloader.json<SearchEntry[]>(searchUrl(stream.query), signal)) ??
      [];
    const own = page.slice(0, searchPageSize);
    stream.waiting.push(...own);
    if (page.length <= searchPageSize || own.length === 0) {
      stream.done = true;
    } else {
      const boundary = own.at(-1)!.uploadtime;
      // Preserve a 51st entry sharing the exact same upload second before stepping `before` below it
      if (
        page[searchPageSize] &&
        page[searchPageSize].uploadtime === boundary
      ) {
        stream.waiting.push(page[searchPageSize]);
      }
      stream.query = { ...stream.query, before: boundary };
    }
  };

  /** The next `count` entries across the streams, newest first. */
  const entries = async (count: number, signal?: AbortSignal) => {
    const result: SearchEntry[] = [];
    while (result.length < count) {
      await Promise.all(
        streams
          .filter((stream) => stream.waiting.length === 0 && !stream.done)
          .map((stream) => fill(stream, signal)),
      );
      let newest: Stream | null = null;
      for (const stream of streams) {
        if (
          stream.waiting.length > 0 &&
          (newest === null ||
            stream.waiting[0].uploadtime > newest.waiting[0].uploadtime)
        ) {
          newest = stream;
        }
      }
      if (newest === null) {
        break;
      }
      const entry = newest.waiting.shift()!;
      if (entry.uploadtime < since) {
        newest.done = true;
        newest.waiting = [];
        continue;
      }
      // a private replay needs its password, which the search does not give
      if (taken.has(entry.id) || entry.private) {
        continue;
      }
      taken.add(entry.id);
      result.push(entry);
    }
    return result;
  };

  const next: Scouting["next"] = async (
    count,
    onReplay,
    onProgress,
    signal,
  ) => {
    const progress: Progress = { asked: 0, read: 0, downloaded: 0, failed: 0 };
    const links = pasted;
    pasted = [];
    const pastedSet = new Set(links);
    const found = await entries(count, signal);
    const ids = [...new Set([...links, ...found.map((entry) => entry.id)])];
    progress.asked = ids.length;
    onProgress({ ...progress });

    const stored = await store.get(ids);
    const fresh: ReadReplay[] = [];
    const flush = async () => {
      if (fresh.length > 0) {
        await store.put(fresh.splice(0));
      }
    };
    const handOver = (replay: ReadReplay, link: boolean) => {
      progress.read++;
      onReplay(replay, link);
      onProgress({ ...progress });
    };

    for (const id of ids) {
      const replay = stored.get(id);
      if (replay) {
        handOver(replay, pastedSet.has(id));
      }
    }

    const missing = ids.filter((id) => !stored.has(id));
    // Child AbortController stops every sibling download immediately if one request hits a fatal ShowdownError
    const batch = new AbortController();
    const relayAbort = () => batch.abort();
    if (signal?.aborted) {
      batch.abort();
    } else {
      signal?.addEventListener("abort", relayAbort, { once: true });
    }

    try {
      await Promise.all(
        missing.map(async (id) => {
          try {
            const file = await downloader.json<ReplayFile>(
              replayJsonUrl(id),
              batch.signal,
            );
            if (!file?.log) {
              progress.failed++;
              onProgress({ ...progress });
              return;
            }
            const parsed = parse ? await parse(file.log) : readGame(file.log);
            if (batch.signal.aborted) {
              return;
            }
            const replay = readReplay(file, id, parsed);
            progress.downloaded++;
            fresh.push(replay);
            if (fresh.length >= 25) {
              await flush();
            }
            handOver(replay, pastedSet.has(id));
          } catch (error) {
            if (isAbort(error) || batch.signal.aborted) {
              return;
            }
            if (error instanceof Error && error.name === "ShowdownError") {
              batch.abort();
              throw error;
            }
            // the reader could not make sense of this log
            progress.failed++;
            onProgress({ ...progress });
          }
        }),
      );
    } finally {
      signal?.removeEventListener("abort", relayAbort);
      await flush();
      await store.trim?.();
    }
    return progress.read;
  };

  const more = () =>
    streams.some((stream) => !stream.done || stream.waiting.length > 0);

  return { next, more };
};
