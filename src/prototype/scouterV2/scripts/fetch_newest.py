"""Throwaway: fetch one player's newest N replays (all formats), for the Scouter v2 mockups."""
import json, sys, time, urllib.request, urllib.error, concurrent.futures as cf, pathlib

user, count, out = sys.argv[1], int(sys.argv[2]), pathlib.Path(sys.argv[3])
UA = {"User-Agent": "replay-scouter-dev (mockup data, one-time)"}

def get(url):
    for wait in (0, 3, 9, 27):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504):
                raise
    raise RuntimeError(url)

entries, before = [], None
while len(entries) < count:
    url = f"https://replay.pokemonshowdown.com/search.json?user={user}" + (f"&before={before}" if before else "")
    page = json.loads(get(url))
    entries += page
    if len(page) < 51:
        break
    before = page[-1]["uploadtime"]
    time.sleep(1)
entries = entries[:count]
print("replays:", len(entries), flush=True)
(out / "search-newest.json").write_text(json.dumps(entries))

def fetch(e):
    target = out / "raw" / f"{e['id']}.json"
    if not target.exists():
        target.write_bytes(get(f"https://replay.pokemonshowdown.com/{e['id']}.json"))
    return e["id"]

with cf.ThreadPoolExecutor(4) as pool:
    for i, _ in enumerate(pool.map(fetch, entries), 1):
        if i % 50 == 0:
            print("fetched", i, flush=True)
print("done", len(entries), flush=True)
