// USI bridge used by the browser, self-play runner and optional native server.
export class USI {
  constructor(engine) {
    this.e = engine;
    this.pending = Promise.resolve();
    engine.addMessageListener((s) => this.onLine?.(s.trim()));
  }
  send(x) {
    this.e.postMessage(x);
  }
  set(k, v) {
    if (this.opts.has(k)) this.send("setoption name " + k + " value " + v);
  }
  async init(threads = 1, hash = 32, options = {}) {
    this.opts = new Set();
    await new Promise((ok) => {
      this.onLine = (x) => {
        if (x.startsWith("option name "))
          this.opts.add(x.slice(12).split(" type ")[0]);
        if (x === "usiok") {
          for (let [k, v] of Object.entries({
            Threads: threads,
            USI_Hash: hash,
            USI_Ponder: false,
            USI_OwnBook: false,
            GenerateAllLegalMoves: true,
            PvInterval: 50,
            EnteringKingRule: "CSARule24",
            ...options,
          }))
            this.set(k, v);
          this.send("isready");
        }
        if (x === "readyok") {
          this.send("usinewgame");
          ok();
        }
      };
      this.send("usi");
    });
    return this;
  }
  stop() {
    if (this.running) this.send("stop");
  }
  run(opts) {
    let p = this.pending.then(() => this.search(opts));
    this.pending = p.catch(() => {});
    return p;
  }
  search({
    position,
    ms = 500,
    nodes = 0,
    depth = 0,
    pv = 1,
    rule = 24,
    progress,
    signal,
  }) {
    return new Promise((ok, fail) => {
      if (signal?.aborted) return fail(Error("中断"));
      this.running = true;
      let lines = [],
        halt = () => this.stop(),
        timer = setTimeout(halt, ms + 100);
      signal?.addEventListener("abort", halt, { once: true });
      this.onLine = (x) => {
        if (x.startsWith("info depth ") && x.includes(" pv ")) {
          let match = x.match(/score (cp|mate) ([+-]?\d+|[+-])/);
          if (!match) return;
          let get = (k) =>
            +(x.match(new RegExp(" " + k + " (\\d+)"))?.[1] || 0);
          let mate =
            match[1] === "mate"
              ? Number(match[2]) || (match[2] === "-" ? -999 : 999)
              : 0;
          let row = {
            cp: mate
              ? Math.sign(mate) * (32000 - Math.abs(mate))
              : Number(match[2]),
            mate,
            nps: get("nps"),
            nodes: get("nodes"),
            depth: get("depth"),
            line: x.split(" pv ")[1].split(" "),
          };
          lines[(get("multipv") || 1) - 1] = row;
          if (lines[0] === row) progress?.(row);
        }
        if (x.startsWith("bestmove ")) {
          clearTimeout(timer);
          signal?.removeEventListener("abort", halt);
          this.running = false;
          let best = x.split(" ")[1],
            a = lines.filter(Boolean);
          if (signal?.aborted) fail(Error("中断"));
          else
            ok({
              best,
              lines: a.filter(
                (l, i) => a.findIndex((v) => v.line[0] === l.line[0]) === i,
              ),
            });
        }
      };
      this.set("MultiPV", pv);
      this.set("EnteringKingRule", rule == 27 ? "CSARule27" : "CSARule24");
      this.send(position);
      this.send(
        nodes
          ? "go nodes " + nodes
          : depth
            ? "go depth " + depth
            : "go movetime " + Math.round(ms),
      );
    });
  }
}
