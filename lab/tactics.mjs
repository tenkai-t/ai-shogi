import { createRequire } from "node:module";
import puzzles from "../puzzles.mjs";
import { USI } from "../usi.mjs";
import { record, outcome, valid } from "../rules.mjs";
import { writeFileSync } from "node:fs";
globalThis.fetch = undefined;
let e = await new USI(
    await createRequire(import.meta.url)("../engine/yaneuraou.k-p.js")(),
  ).init(2, 32),
  out = [];
for (let a of puzzles) {
  let q = record({ start: a.s, moves: a.line });
  if (outcome(q)?.reason !== "詰み") throw Error(a.s);
  e.send("usinewgame");
  let r = await e.run({ position: "position sfen " + a.s, ms: 500 });
  let p = record({ start: a.s, moves: [] }).position;
  if (!valid(p, r.best)) throw Error(r.best);
  out.push({
    n: a.line.length,
    match: r.best === a.line[0],
    actual: r.best,
    expected: a.line[0],
    ...r.lines[0],
  });
}
writeFileSync("app/lab/tactics.json", JSON.stringify(out));
console.log(out.filter((x) => x.match).length, process.memoryUsage().rss);
process.exit();
