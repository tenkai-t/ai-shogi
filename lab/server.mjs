// Local analysis origin. Terminate TLS and require access control at a private proxy for remote use.
import { USI } from "../usi.mjs";
import { T, safePos, valid } from "../rules.mjs";
import { createRequire } from "node:module";
import { createInterface } from "node:readline";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
const env = process.env,
  origin = env.ORIGIN || "https://tenkai-t.github.io";
async function engine(path) {
  let e;
  if (path) {
    const proc = spawn(path, [], { cwd: env.ENGINE_DIR || "." });
    proc.on("exit", () => process.exit(1));
    e = {
      postMessage: (s) => proc.stdin.write(s + "\n"),
      addMessageListener: (fn) =>
        createInterface({ input: proc.stdout }).on("line", fn),
    };
  } else {
    globalThis.fetch = undefined;
    e = await createRequire(import.meta.url)("../engine/yaneuraou.k-p.js")();
  }
  return new USI(e).init(
    Math.max(1, Math.min(16, Number(env.THREADS || 2))),
    128,
  );
}
const engines = await Promise.all([
  engine(env.ENGINE_A),
  ...(env.ENGINE_B ? [engine(env.ENGINE_B)] : []),
]);
let busy = false;
createServer(async (req, res) => {
  if (req.headers.origin !== origin || req.url !== "/think") {
    res.writeHead(403).end();
    return;
  }
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.writeHead(204).end();
    return;
  }
  if (
    req.method !== "POST" ||
    busy ||
    req.headers["content-type"] !== "application/json"
  ) {
    res.writeHead(429).end();
    return;
  }
  busy = true;
  try {
    let buf = "";
    for await (let chunk of req) {
      buf += chunk;
      if (buf.length > 16384) throw Error();
    }
    let d = JSON.parse(buf);
    if (
      typeof d.position !== "string" ||
      /[\r\n]/.test(d.position) ||
      !/^position (startpos|sfen [a-zA-Z1-9+\/]+ [bw] [a-zA-Z0-9-]+ \d+)( moves ([1-9PLNSGBR][a-i*][1-9][a-i]\+? ?)+)?$/.test(
        d.position,
      )
    )
      throw Error();
    let r = T.Record.newByUSI(d.position);
    if (r instanceof Error) throw Error();
    safePos(r.initialPosition.sfen);
    let p = r.initialPosition.clone();
    for (let n of r.moves.slice(1)) {
      let m = valid(p, n.move.usi);
      if (!m) throw Error();
      p.doMove(m);
    }
    let opts = {
      position: r.usi,
      ms: Math.min(30000, Math.max(100, Number(d.ms) || 500)),
      pv: Math.min(9, Math.max(1, d.pv | 0)),
      rule: d.rule === 27 ? 27 : 24,
    };
    let answers = await Promise.all(engines.map((e) => e.run(opts)));
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ...answers[0], comparison: answers[1] || null }));
  } catch {
    res.writeHead(400).end();
  } finally {
    busy = false;
  }
}).listen(Number(env.PORT || 8181), "127.0.0.1", () =>
  console.log("USI ready"),
);
