/**
 * The replays read so far, kept in the browser (IndexedDB) so that a repeated search downloads only
 * what is new. A replay is kept as what the reader made of it, with the reader's version: a newer
 * reader reads it again. The store holds at most `limit` replays and drops the oldest first.
 */
import type { ScoutGame } from "@fulllifegames/replay-scout";

/** The reader whose Games the store holds; the spec holds it to the installed package. */
export const readerVersion = "replay-scout 1.2.0";

/** One replay as the reader read it. */
export interface ReadReplay {
  /** The replay id; a private replay's carries its password. */
  id: string;
  formatId: string;
  /** The Format's name as the site gave it. */
  formatName: string;
  /** Upload time in Unix seconds. */
  time: number;
  views: number;
  game: ScoutGame;
}

interface Stored extends ReadReplay {
  reader: string;
}

export interface ReplayStore {
  /** The replays of these ids the store holds, read by the current reader. */
  get: (ids: string[]) => Promise<Map<string, ReadReplay>>;
  put: (replays: ReadReplay[]) => Promise<void>;
}

const strip = ({ reader: _, ...replay }: Stored): ReadReplay => replay;

/** A store that lives as long as the page; for tests, and where the browser has no IndexedDB. */
export const memoryStore = (limit = 20_000): ReplayStore => {
  const replays = new Map<string, Stored>();
  return {
    get: async (ids) => {
      const found = new Map<string, ReadReplay>();
      for (const id of ids) {
        const stored = replays.get(id);
        if (stored && stored.reader === readerVersion) {
          found.set(id, strip(stored));
        }
      }
      return found;
    },
    put: async (list) => {
      for (const replay of list) {
        replays.set(replay.id, { ...replay, reader: readerVersion });
      }
      if (replays.size > limit) {
        const oldest = [...replays.values()]
          .sort((a, b) => a.time - b.time)
          .slice(0, replays.size - limit);
        for (const replay of oldest) {
          replays.delete(replay.id);
        }
      }
    },
  };
};

const request = <T>(asked: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    asked.addEventListener("success", () => resolve(asked.result));
    asked.addEventListener("error", () => reject(asked.error));
  });

const done = (transaction: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.addEventListener("complete", () => resolve());
    transaction.addEventListener("error", () => reject(transaction.error));
    transaction.addEventListener("abort", () => reject(transaction.error));
  });

const storeName = "replays";

const open = (name: string) =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const opening = indexedDB.open(name, 1);
    opening.addEventListener("upgradeneeded", () => {
      const replays = opening.result.createObjectStore(storeName, {
        keyPath: "id",
      });
      replays.createIndex("time", "time");
    });
    opening.addEventListener("success", () => resolve(opening.result));
    opening.addEventListener("error", () => reject(opening.error));
    opening.addEventListener("blocked", () =>
      reject(new Error("IndexedDB is blocked")),
    );
  });

const opened = new Map<string, ReplayStore>();

/**
 * The store in IndexedDB, one per name for the whole visit. Where the browser refuses it (a private
 * window, blocked site data), the replays live in memory for the visit instead.
 */
export const browserStore = (
  name = "replay-scouter",
  limit = 20_000,
): ReplayStore => {
  let store = opened.get(name);
  if (!store) {
    store = openBrowserStore(name, limit);
    opened.set(name, store);
  }
  return store;
};

const openBrowserStore = (name: string, limit: number): ReplayStore => {
  const fallback = memoryStore(limit);
  let database: Promise<IDBDatabase | null> | null = null;
  const connect = () =>
    (database ??= (
      typeof indexedDB === "undefined" ? Promise.resolve(null) : open(name)
    ).catch(() => null));

  const trim = async (database_: IDBDatabase) => {
    const transaction = database_.transaction(storeName, "readwrite");
    const replays = transaction.objectStore(storeName);
    const excess = (await request(replays.count())) - limit;
    if (excess > 0) {
      let left = excess;
      const cursor = replays.index("time").openCursor();
      cursor.addEventListener("success", () => {
        const at = cursor.result;
        if (at && left > 0) {
          at.delete();
          left--;
          at.continue();
        }
      });
    }
    await done(transaction);
  };

  return {
    get: async (ids) => {
      const database_ = await connect();
      if (!database_) {
        return fallback.get(ids);
      }
      try {
        const transaction = database_.transaction(storeName, "readonly");
        const replays = transaction.objectStore(storeName);
        const found = await Promise.all(
          ids.map((id) => request<Stored | undefined>(replays.get(id))),
        );
        const result = new Map<string, ReadReplay>();
        for (const stored of found) {
          if (stored && stored.reader === readerVersion) {
            result.set(stored.id, strip(stored));
          }
        }
        return result;
      } catch {
        return fallback.get(ids);
      }
    },
    put: async (list) => {
      const database_ = await connect();
      if (!database_ || list.length === 0) {
        await fallback.put(list);
        return;
      }
      try {
        const transaction = database_.transaction(storeName, "readwrite");
        const replays = transaction.objectStore(storeName);
        for (const replay of list) {
          replays.put({ ...replay, reader: readerVersion } satisfies Stored);
        }
        await done(transaction);
        await trim(database_);
      } catch {
        await fallback.put(list);
      }
    },
  };
};
