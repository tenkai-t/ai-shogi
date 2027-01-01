import {
  B,
  W,
  T,
  init,
  fromSF,
  legal,
  valid,
  record,
  outcome,
  declaration,
} from "../rules.mjs";
import assert from "node:assert/strict";
let p = fromSF(init);
function perft(p, n) {
  let list = legal(p);
  if (n === 1) return list.length;
  let count = 0;
  for (let m of list) {
    p.doMove(m);
    count += perft(p, n - 1);
    p.undoMove(m);
  }
  return count;
}
assert.deepEqual(
  [1, 2, 3].map((d) => perft(p, d)),
  [30, 900, 25470],
);
for (let [s, u, v] of [
  ["4k4/9/9/9/4P4/9/9/9/4K4 b P 1", "P*5d", false],
  ["4k4/9/9/9/4P4/9/9/9/4K4 b P 1", "P*6d", true],
  ["4k4/9/9/9/9/9/9/9/4K4 b N 1", "N*6b", false],
  ["4k4/9/9/9/9/9/9/9/4K4 b L 1", "L*1a", false],
  ["4k4/P8/9/9/9/9/9/9/4K4 b - 1", "9b9a", false],
  ["4k4/P8/9/9/9/9/9/9/4K4 b - 1", "9b9a+", true],
  ["4k4/9/9/9/4r4/9/4G4/9/4K4 b - 1", "5g4g", false],
  ["3lkl3/9/4G4/9/9/9/9/9/4K4 b P 1", "P*5b", false],
  ["3lk4/9/4G4/9/9/9/9/9/4K4 b P 1", "P*5b", true],
])
  assert.equal(!!valid(fromSF(s), u), v, u);
assert.equal(
  outcome(record({ start: "3lkl3/9/4G4/9/9/9/9/9/4K4 b G 1", moves: ["G*5b"] }))
    .winner,
  B,
);
assert.equal(
  outcome(
    record({
      start: init,
      moves: Array(3).fill(["5i5h", "5a5b", "5h5i", "5b5a"]).flat(),
    }),
  ).reason,
  "千日手",
);
assert.equal(
  outcome(
    record({
      start: "4k4/5R3/9/9/9/9/9/9/4K4 b - 1",
      moves: Array(3).fill(["4b5b", "5a4a", "5b4b", "4a5a"]).flat(),
    }),
  ).winner,
  W,
);
assert.equal(
  declaration(fromSF("PPPPKPPPP/3GG4/9/9/9/9/9/9/4k4 b 2R2B 1"), 27),
  "win",
);
for (let fmt of ["CSA", "KIF"]) {
  let r = record({
    start: init,
    moves: ["7g7f", "3c3d", "8h2b+", "3a2b", "B*5e"],
  });
  let out = T["import" + fmt](T["export" + fmt](r));
  out.goto(5);
  assert.equal(out.position.sfen, r.position.sfen);
}
console.log("rules OK");
import puzzles from "../puzzles.mjs";
import { openings } from "../lessons.mjs";
for (let a of puzzles)
  assert.equal(outcome(record({ start: a.s, moves: a.line })).reason, "詰み");
for (let [, line] of openings) record({ start: init, moves: line.split(" ") });
console.log("puzzles and openings OK");
