import { createPlayerFiles } from "./playerFiles";
import type { PartRequest, PartResponse } from "./playerWorker";
import { gen9ouFile } from "./testData";

/** Stands in for the browser's Worker; the specs answer in its place. */
class FakeWorker {
  static readonly started: FakeWorker[] = [];
  readonly asked: PartRequest[] = [];
  ended = false;
  private readonly listeners: Record<string, (event: unknown) => void> = {};

  constructor() {
    FakeWorker.started.push(this);
  }
  addEventListener(type: string, listener: (event: unknown) => void) {
    this.listeners[type] = listener;
  }
  postMessage(message: PartRequest) {
    this.asked.push(message);
  }
  terminate() {
    this.ended = true;
  }
  answer(response: PartResponse) {
    this.listeners.message({ data: response });
  }
  crash() {
    this.listeners.error({});
  }
}

describe("a Player's files, read by a worker", () => {
  beforeEach(() => {
    FakeWorker.started.length = 0;
    vi.stubGlobal("Worker", FakeWorker);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks one worker for each Format once, and gives each answer to its request", async () => {
    const files = createPlayerFiles();
    const first = files.load("gen9ou", "alice");
    const second = files.load("gen8ou", "alice");
    expect(files.load("gen9ou", "alice")).toBe(first);

    const [worker, ...others] = FakeWorker.started;
    expect(others).toEqual([]);
    expect(worker.asked).toMatchObject([
      { path: "Formats/gen9ou.json", player: "alice" },
      { path: "Formats/gen8ou.json", player: "alice" },
    ]);
    // a worker has no page to resolve a relative address against
    expect(worker.asked[0].base).toMatch(/^https?:\/\//);

    worker.answer({ id: worker.asked[1].id, error: "answered with 500" });
    worker.answer({ id: worker.asked[0].id, part: gen9ouFile });
    await expect(first).resolves.toBe(gen9ouFile);
    await expect(second).rejects.toThrow("answered with 500");

    // a failed request is tried again
    void files.load("gen8ou", "alice");
    expect(worker.asked).toHaveLength(3);
  });

  it("ends the worker with the page, and starts a new one after a crash", async () => {
    const files = createPlayerFiles();
    const lost = files.load("gen9ou", "alice");
    FakeWorker.started[0].crash();
    await expect(lost).rejects.toThrow("worker failed");

    const left = files.load("gen9ou", "alice");
    expect(FakeWorker.started).toHaveLength(2);
    files.dispose();
    await expect(left).rejects.toThrow("left");
    expect(FakeWorker.started[1].ended).toBe(true);
  });
});
