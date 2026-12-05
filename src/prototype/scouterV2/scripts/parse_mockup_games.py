"""PROTOTYPE, throwaway: read replay JSONs into the Games of the Scouter v2 mockups (a rough stand-in for the package)."""
import json, sys, pathlib, re

raw, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])

def side_of(ident):  # "p1a: Nick" -> ("p1", "Nick")
    m = re.match(r"(p[1-4])[a-d]?: ?(.*)", ident)
    return (m.group(1), m.group(2)) if m else (None, None)

def species_of(details):
    return details.split(",")[0].strip()

def base_of(species):
    for suffix in ("-Mega-X", "-Mega-Y", "-Mega", "-Primal", "-Tera", "-Terastal", "-Stellar"):
        if species.endswith(suffix):
            return species[: -len(suffix)]
    return species

def read(replay):
    log = replay["log"].split("\n")
    names, preview, turn = {}, {"p1": [], "p2": []}, 0
    mons = {}  # (side, nick) -> mon
    order = {"p1": [], "p2": []}
    leads = {"p1": [], "p2": []}
    tera, faints, winner, end, had_preview, gametype = {}, [], None, "faint", False, "singles"
    def mon(side, nick, species=None):
        key = (side, nick)
        if key not in mons:
            if species is None:
                return None
            mons[key] = {"species": base_of(species), "item": None, "ability": None, "tera": None, "moves": []}
            order[side].append(key)
        return mons[key]
    for line in log:
        parts = line.split("|")
        if len(parts) < 2:
            continue
        kind, args = parts[1], parts[2:]
        tags = {a.split("]")[0][1:]: a.split("] ", 1)[1] if "] " in a else "" for a in args if a.startswith("[")}
        plain = [a for a in args if not a.startswith("[")]
        if kind == "player" and len(args) >= 2 and args[1]:
            names[args[0]] = args[1]
        elif kind == "gametype" and args:
            gametype = args[0]
        elif kind == "poke" and len(args) >= 2:
            preview[args[0]].append(base_of(species_of(args[1])))
        elif kind == "teampreview":
            had_preview = True
        elif kind == "turn":
            turn = int(args[0])
        elif kind in ("switch", "drag", "replace") and len(args) >= 2:
            side, nick = side_of(args[0])
            if side:
                m = mon(side, nick, species_of(args[1]))
                if turn == 0 and kind == "switch" and m["species"] not in leads[side]:
                    leads[side].append(m["species"])
        elif kind == "move" and len(args) >= 2:
            side, nick = side_of(args[0])
            m = mon(side, nick) if side else None
            name = args[1]
            if m and "from" not in tags and name != "Struggle" and not name.startswith(("Max ", "G-Max ")) and name not in m["moves"]:
                m["moves"].append(name)
        elif kind in ("-item", "-enditem") and len(args) >= 2:
            side, nick = side_of(args[0])
            m = mon(side, nick) if side else None
            if m and not m["item"] and tags.get("from", "") not in ("move: Trick", "move: Switcheroo", "move: Thief", "move: Covet", "move: Knock Off"):
                m["item"] = args[1]
            elif m and not m["item"] and kind == "-enditem" and tags.get("from") == "move: Knock Off":
                m["item"] = args[1]
        elif kind == "-mega" and len(args) >= 3:
            side, nick = side_of(args[0])
            m = mon(side, nick) if side else None
            if m:
                m["item"] = args[2]
        elif kind == "-terastallize" and len(args) >= 2:
            side, nick = side_of(args[0])
            m = mon(side, nick) if side else None
            if m:
                m["tera"] = args[1]
                tera[side] = {"species": m["species"], "type": args[1], "turn": turn}
        elif kind == "faint" and args:
            side, nick = side_of(args[0])
            m = mon(side, nick) if side else None
            if m:
                faints.append({"side": side, "species": m["species"], "turn": turn})
        elif kind == "win" and args:
            winner = args[0]
        elif kind == "tie":
            end = "tie"
        elif kind == "-message" and args:
            if args[0].endswith(" forfeited."):
                end = "forfeit"
            elif "lost due to inactivity" in args[0]:
                end = "timer"
        if "from" in tags and tags["from"].startswith("item: ") and args:
            holder = tags.get("of") or args[0]
            side, nick = side_of(holder if kind not in ("-item",) else args[0])
            m = mon(side, nick) if side else None
            if m and not m["item"]:
                m["item"] = tags["from"][6:]
        if "from" in tags and tags["from"].startswith("ability: ") and args:
            holder = tags.get("of") or args[0]
            side, nick = side_of(holder)
            m = mon(side, nick) if side else None
            if m and not m["ability"]:
                m["ability"] = tags["from"][9:]
        if kind == "-ability" and len(args) >= 2 and "from" not in tags:
            side, nick = side_of(args[0])
            m = mon(side, nick) if side else None
            if m and not m["ability"]:
                m["ability"] = args[1]
    sides = []
    for side in ("p1", "p2"):
        team = [mons[key] for key in order[side]]
        seen = {m["species"] for m in team}
        for species in preview[side]:
            if species not in seen and not species.endswith("-*"):
                team.append({"species": species, "item": None, "ability": None, "tera": None, "moves": []})
            elif species.endswith("-*") and not any(s.startswith(species[:-2]) for s in seen):
                team.append({"species": species[:-2], "item": None, "ability": None, "tera": None, "moves": []})
        sides.append({"name": names.get(side, ""), "team": team, "leads": leads[side], "tera": tera.get(side)})
    return {
        "id": replay["id"], "format": replay["format"], "formatid": replay.get("formatid"),
        "uploadtime": replay["uploadtime"], "rating": replay.get("rating"), "gametype": gametype,
        "preview": had_preview, "turns": turn, "end": end, "winner": winner,
        "sides": sides, "faints": faints,
    }

games = []
for path in sorted(raw.glob("*.json")):
    try:
        games.append(read(json.loads(path.read_text())))
    except Exception as e:  # a throwaway reader: skip what it cannot read, say so
        print("skipped", path.name, e, file=sys.stderr)
games.sort(key=lambda g: -g["uploadtime"])
out.write_text(json.dumps(games, separators=(",", ":")))
print(len(games), "games,", out.stat().st_size // 1024, "KB")
