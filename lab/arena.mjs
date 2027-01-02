import { hao } from "./hao.mjs";
import { createRequire } from "node:module";
import { USI } from "../usi.mjs";
import { B, W, T, init, record, valid, opp, declaration } from "../rules.mjs";
import { cpus } from "node:os";
import { appendFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
const Y = createRequire(import.meta.url)("../engine/yaneuraou.k-p.js");
globalThis.fetch = undefined;
async function create(path) {
  if (path === "hao") return new USI(await hao()).init(1, 16, { FV_SCALE: 20 });
  if (!path || path === "petite") return new USI(await Y()).init(1, 16);
  let proc = spawn(path, [], { cwd: process.env.ENGINE_DIR || "." });
  proc.on("error", (e) => {
    console.error(e);
    process.exit(1);
  });
  proc.on("exit", () => process.exit(2));
  return new USI({
    postMessage: (s) => proc.stdin.write(s + "\n"),
    addMessageListener: (fn) =>
      createInterface({ input: proc.stdout }).on("line", fn),
  }).init(
    1,
    16,
    path === process.env.ENGINE_B && process.env.OPPONENT === "fairy"
      ? { EvalFile: process.env.NET, USI_Hash: 16, Use_NNUE: true }
      : { FV_SCALE: 20 },
  );
}
let [count = 2, id = 0, a = 2600, b = 700, file = "games.jsonl"] =
  process.argv.slice(2);
let eng = [
  await create(process.env.ENGINE_A),
  await create(process.env.ENGINE_B),
];
let seeds = [
  "7g7f 3c3d",
  "2g2f 8c8d",
  "7g7f 8c8d 6i7h 4a3b",
  "7g7f 3c3d 6g6f 8c8d 2h6h",
  "2g2f 3c3d 2f2e 2b3c",
  "7g7f 3c3d 7f7e",
  "5g5f 3c3d 2h5h",
  "7g7f 3c3d 8h2b+ 3a2b",
  "7g7f 8c8d 2g2f 8d8e",
  "2g2f 3c3d 7g7f 4c4d 2f2e 2b3c",
];
for (let i = +id; i < +id + +count; i++) {
  let pair = i >> 1,
    opening = seeds[pair % seeds.length].split(" "),
    moves = opening.slice(),
    r = record({ start: init, moves }),
    winner = null,
    reason = "上限",
    rows = [],
    start = Date.now();
  for (
    let k = 0;
    k < (pair < 50 ? 2 * Math.floor(pair / 10) : 6 + 2 * (pair % 5));
    k++
  ) {
    const { legal } = await import("../rules.mjs");
    let list = legal(r.position);
    let m = list[(pair * 37 + 13 * k) % list.length];
    r.append(m);
    moves.push(m.usi);
  }
  let prefix = moves.length;
  for (let n = 0; n < 300; n++) {
    let p = r.position,
      side = p.color,
      idx = (side === B ? 0 : 1) ^ (i % 2);
    let t = performance.now();
    let o = await eng[idx].run({
      position: r.usi,
      nodes: process.env.TIME ? 0 : +[a, b][idx],
      ms: process.env.TIME ? +[a, b][idx] : 3000,
    });
    let m = valid(p, o.best);
    if (!m) {
      if (o.best === "win" && declaration(p) === "win") {
        winner = side;
        reason = "入玉";
        break;
      }
      if (o.best === "resign") {
        winner = opp(side);
        reason = "投了・詰み";
        break;
      }
      throw Error(r.usi + " " + o.best);
    }
    let l = o.lines[0];
    rows.push([
      l?.cp,
      l?.depth,
      l?.nodes,
      l?.nps,
      Math.round(performance.now() - t),
    ]);
    if (!r.append(m)) throw Error("illegal");
    moves.push(m.usi);
    if (r.repetition) {
      winner = r.perpetualCheck ? opp(r.perpetualCheck) : null;
      reason = "千日手";
      break;
    }
  }
  let score = winner === null ? 0.5 : +(winner === (i % 2 ? W : B));
  appendFileSync(
    file,
    JSON.stringify({
      i,
      names: [
        process.env.ENGINE_A || "petite",
        process.env.OPPONENT || process.env.ENGINE_B || "petite",
      ],
      unit: process.env.TIME ? "ms" : "nodes",
      prefix,
      a: +a,
      b: +b,
      score,
      winner,
      reason,
      moves,
      rows,
      elapsed: Date.now() - start,
      cpu: cpus()[0].model,
    }) + "\n",
  );
  console.log(i, score, reason, moves.length);
  for (let e of eng) {
    e.send(
      "gameover " +
        (winner === null
          ? "draw"
          : (eng.indexOf(e) === 0) === (score === 1)
            ? "win"
            : "lose"),
    );
    e.send("usinewgame");
  }
}
process.exit();
