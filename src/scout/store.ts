/**
 * The replays read so far, kept in the browser (IndexedDB) so that a repeated search downloads only
 * what is new. A replay is kept as what the reader made of it, with the reader's version: a newer
 * reader reads it again. The store holds at most `limit` replays and drops the least-recently used
 * first (so scouting older generations never evicts itself).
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
  /** Match rating reported by Showdown's replay JSON, when present. */
  rating?: number | null;
  game: ScoutGame;
}

interface Stored extends ReadReplay {
  reader: string;
  /** Monotonic timestamp (ms) of when this replay was last stored or read. */
  accessedAt: number;
}

export interface ReplayStore {
  /** The replays of these ids the store holds, read by the current reader. */
  get: (ids: string[]) => Promise<Map<string, ReadReplay>>;
  put: (replays: ReadReplay[]) => Promise<void>;
  /** Purges stale reader versions and trims entries beyond `limit` by least-recently used. */
  trim?: () => Promise<void>;
  /** Removes every cached replay from the store. */
  clear?: () => Promise<void>;
}

const strip = ({
  reader: _reader,
  accessedAt: _accessed,
  ...replay
}: Stored): ReadReplay => replay;

/** Touch accessedAt in IndexedDB at most once an hour per replay to keep reads mostly readonly. */
const touchIntervalMs = 3_600_000;

let lastStamp = 0;
const nextStamp = () => {
  const now = Date.now();
  lastStamp = now > lastStamp ? now : lastStamp + 1;
  return lastStamp;
};

/** A store that lives as long as the page; for tests, and where the browser has no IndexedDB. */
export const memoryStore = (limit = 20_000): ReplayStore => {
  const replays = new Map<string, Stored>();

  const enforceLimit = () => {
    for (const [id, entry] of replays) {
      if (entry.reader !== readerVersion) {
        replays.delete(id);
      }
    }
    if (replays.size > limit) {
      const oldest = [...replays.values()]
        .sort((a, b) => a.accessedAt - b.accessedAt)
        .slice(0, replays.size - limit);
      for (const replay of oldest) {
        replays.delete(replay.id);
      }
    }
  };

  return {
    get: async (ids) => {
      const found = new Map<string, ReadReplay>();
      for (const id of ids) {
        const stored = replays.get(id);
        if (stored && stored.reader === readerVersion) {
          stored.accessedAt = nextStamp();
          found.set(id, strip(stored));
        }
      }
      return found;
    },
    put: async (list) => {
      for (const replay of list) {
        replays.set(replay.id, {
          ...replay,
          reader: readerVersion,
          accessedAt: nextStamp(),
        });
      }
      enforceLimit();
    },
    trim: async () => {
      enforceLimit();
    },
    clear: async () => {
      replays.clear();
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
const databaseVersion = 2;

const open = (name: string) =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const opening = indexedDB.open(name, databaseVersion);
    opening.addEventListener("upgradeneeded", () => {
      const database = opening.result;
      let replays: IDBObjectStore;
      if (database.objectStoreNames.contains(storeName)) {
        replays = opening.transaction!.objectStore(storeName);
      } else {
        replays = database.createObjectStore(storeName, { keyPath: "id" });
        replays.createIndex("time", "time");
      }
      if (!replays.indexNames.contains("accessedAt")) {
        replays.createIndex("accessedAt", "accessedAt");
        // Backfill v1 records so every existing entry participates in LRU trimming
        const cursor = replays.openCursor();
        cursor.addEventListener("success", () => {
          const entry = cursor.result;
          if (!entry) {
            return;
          }
          const record = entry.value as Partial<Stored>;
          if (typeof record.accessedAt !== "number") {
            entry.update({
              ...record,
              accessedAt: (record.time ?? 0) * 1000,
            });
          }
          entry.continue();
        });
      }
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

  const touchStale = (database_: IDBDatabase, records: Stored[]) => {
    if (records.length === 0) {
      return;
    }
    try {
      const transaction = database_.transaction(storeName, "readwrite");
      const replays = transaction.objectStore(storeName);
      for (const record of records) {
        replays.put({ ...record, accessedAt: nextStamp() } satisfies Stored);
      }
    } catch {
      // Best-effort LRU touch; failures do not affect reads
    }
  };

  const trimDatabase = async (database_: IDBDatabase) => {
    const transaction = database_.transaction(storeName, "readwrite");
    const replays = transaction.objectStore(storeName);
    const total = await request(replays.count());
    let removed = 0;

    // First clear stale reader versions when near capacity or on periodic trims
    if (total > limit) {
      const excess = total - limit;
      const index = replays.indexNames.contains("accessedAt")
        ? replays.index("accessedAt")
        : replays.index("time");
      await new Promise<void>((resolve, reject) => {
        const cursor = index.openCursor();
        cursor.addEventListener("success", () => {
          const at = cursor.result;
          if (!at) {
            resolve();
            return;
          }
          const value = at.value as Partial<Stored>;
          if (value.reader !== readerVersion) {
            at.delete();
            removed++;
            at.continue();
            return;
          }
          if (excess > removed) {
            at.delete();
            removed++;
            at.continue();
            return;
          }
          resolve();
        });
        cursor.addEventListener("error", () => reject(cursor.error));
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
        const stale: Stored[] = [];
        const now = Date.now();
        for (const stored of found) {
          if (stored && stored.reader === readerVersion) {
            result.set(stored.id, strip(stored));
            if (now - (stored.accessedAt ?? 0) > touchIntervalMs) {
              stale.push(stored);
            }
          }
        }
        if (stale.length > 0) {
          touchStale(database_, stale);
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
          replays.put({
            ...replay,
            reader: readerVersion,
            accessedAt: nextStamp(),
          } satisfies Stored);
        }
        await done(transaction);
      } catch {
        await fallback.put(list);
      }
    },
    trim: async () => {
      const database_ = await connect();
      if (!database_) {
        await fallback.trim?.();
        return;
      }
      try {
        await trimDatabase(database_);
      } catch {
        // Non-fatal maintenance failure
      }
    },
    clear: async () => {
      await fallback.clear?.();
      const database_ = await connect();
      if (!database_) {
        return;
      }
      try {
        const transaction = database_.transaction(storeName, "readwrite");
        transaction.objectStore(storeName).clear();
        await done(transaction);
      } catch {
        // Ignore clear failures in restricted storage contexts
      }
    },
  };
};
