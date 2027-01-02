"""Replay every move independently. Run from any directory with cshogi."""
import gzip
import json
from pathlib import Path
from statistics import median
import cshogi

def check(name, size):
    path = Path(__file__).parent / "v2" / (name + ".jsonl.gz")
    with gzip.open(path, "rt") as f:
        games = sorted(map(json.loads, f), key=lambda r: r["i"])
    assert len(games) == len({g["i"] for g in games}) == size
    times = [[], []]
    wins = losses = moves = 0
    for g in games:
        i = g["i"]
        if i % 2 == 0:
            prefix = g["moves"][:g["prefix"]]
        else:
            assert prev + 1 == i and prefix == g["moves"][:g["prefix"]]
        prev = i
        b = cshogi.Board()
        for u in g["moves"]:
            m = b.move_from_usi(u)
            assert m and b.is_legal(m), (name, i, u, b.sfen())
            b.push(m)
            moves += 1
        if g["reason"] == "mate":
            assert b.is_game_over()
        if g["reason"] in ("mate", "投了・詰み"):
            assert g["score"] == int(b.turn != i % 2)
        for j, row in enumerate(g.get("rows", [])):
            times[(j + g["prefix"] + i) % 2].append(row[-1])
        wins += g["score"] == 1
        losses += g["score"] == 0
    print(name, "W/L/D", wins, losses, size - wins - losses, "moves", moves,
          "median ms", [median(t) for t in times if t])

if __name__ == "__main__":
    for name, size in [("htest",96), ("pduel",200), ("ext-hao",12), ("ext-petite",12), ("long",24)]:
        check(name, size)
