import { valid, legal, opp, record, T } from "./rules.mjs";
let worker,
  serial = 0,
  key = "",
  fail = false,
  heavyFailed = false,
  chosen = "petite",
  booting = false;
export const canUseHao = () =>
  !heavyFailed &&
  !fail &&
  self.crossOriginIsolated &&
  typeof DecompressionStream === "function";
export function resetModel() {
  if (booting) return;
  worker?.terminate();
  worker = null;
  heavyFailed = false;
  fail = false;
  chosen = "petite";
}
export const engineName = () =>
  !fail && self.crossOriginIsolated
    ? chosen === "hao"
      ? "やねうら王 Háo"
      : "やねうら王 NNUE"
    : "簡易探索";
export const levels =
  "見習い 足軽 武士 侍 剣豪 達人 豪傑 将軍 名人 棋神 龍神 天帝".split(" ");
export const styles =
  "万能型 超攻撃型 鉄壁守備型 居飛車型 振り飛車型 奇襲型 持久戦型 終盤特化型 カウンター型 自分AI".split(
    " ",
  );
export const modes = ["軽量", "本格", "天帝"];
export function local(opts, signal, progress, mode = 1) {
  let threads = Math.min(
    [1, 2, 4][mode],
    Math.max(1, (navigator.hardwareConcurrency || 2) - 1),
  );
  chosen = opts.model === "hao" && canUseHao() ? "hao" : "petite";
  let type = engineName(),
    k = type + threads;
  if (!worker || key !== k) {
    worker?.terminate();
    booting = type !== "簡易探索";
    worker =
      type === "簡易探索"
        ? new Worker("./fallback.mjs", { type: "module" })
        : new Worker("./engine-host.js");
    key = k;
  }
  const w = worker,
    id = ++serial;
  return new Promise((ok, bad) => {
    let cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", stop);
      w.removeEventListener("message", receive);
      w.removeEventListener("error", broken);
    };
    function stop() {
      if (booting && worker === w) {
        w.terminate();
        worker = null;
        booting = false;
      } else w.postMessage({ id, stop: true });
      cleanup();
      bad(Error("中断"));
    }
    function broken(e) {
      cleanup();
      w.terminate();
      if (worker === w) {
        worker = null;
        booting = false;
      }
      if (type !== "簡易探索") {
        if (chosen === "hao") {
          heavyFailed = true;
          progress?.({
            loading: "Háo が使えないため水匠に切替中…",
            fallback: true,
          });
        } else {
          fail = true;
          progress?.({ loading: "簡易探索に切替中…", fallback: true });
        }
        console.warn(e);
        local(opts, signal, progress, mode).then(ok, bad);
      } else bad(Error("探索に失敗しました"));
    }
    function receive({ data: d }) {
      if (d.id !== id) return;
      if (d.info) {
        if (d.info.ready) {
          booting = false;
          clearTimeout(timer);
          timer = setTimeout(broken, opts.ms + 12000);
        }
        progress?.(d.info);
        return;
      }
      if (d.error) return broken(d.error);
      cleanup();
      ok(d.result);
    }
    let timer = setTimeout(
      broken,
      opts.ms + (chosen === "hao" && booting ? 150000 : 20000),
    );
    if (signal?.aborted) return stop();
    signal?.addEventListener("abort", stop, { once: true });
    w.addEventListener("message", receive);
    w.addEventListener("error", broken);
    w.postMessage({
      ...opts,
      model: chosen,
      threads,
      hash: [12, 24, 32][mode],
      id,
    });
  });
}
export async function analyse(
  r,
  {
    ms = 400,
    pv = 3,
    mode = 1,
    signal,
    progress,
    rule = 24,
    model = "petite",
    url = "",
    nodes = 0,
  } = {},
) {
  let opts = {
    model,
    position: r.usi,
    sfen: r.position.sfen,
    ms,
    pv,
    rule,
    nodes,
  };
  let res;
  if (url && mode === 2) {
    let resp = await fetch(url, {
      method: "POST",
      body: JSON.stringify(opts),
      headers: { "content-type": "application/json" },
      signal: AbortSignal.any([
        signal || new AbortController().signal,
        AbortSignal.timeout(ms + 15000),
      ]),
    });
    if (!resp.ok) throw Error("演算サーバーの応答がありません");
    res = await resp.json();
  } else res = await local(opts, signal, progress, mode);
  res.lines = res.lines.filter(
    (l) => valid(r.position, l.line[0]) && Number.isFinite(l.cp),
  );
  for (let l of res.lines) {
    let p = r.position.clone(),
      a = [];
    for (let u of l.line.slice(0, 32)) {
      let m = valid(p, u);
      if (!m) break;
      p.doMove(m);
      a.push(m.usi);
    }
    l.line = a;
  }
  return res;
}
export function features(p, m) {
  let f = m.from.file,
    t = m.to.file,
    rank = p.color === "black" ? m.to.rank : 10 - m.to.rank,
    cap = +!!m.capturedPieceType;
  let q = p.clone();
  q.doMove(m);
  return [
    +q.checked,
    cap,
    +(rank <= 4),
    +m.promote,
    +(["king", "gold", "silver"].includes(m.pieceType) && rank >= 7),
    +(m.pieceType === "rook" && (p.color === "black" ? t >= 5 : t <= 5)),
    +(m.pieceType === "pawn" && (t === 1 || t === 9)),
    +!f,
  ];
}
export function pick(r, res, lv, style, profile = {}, book = {}) {
  let p = r.position,
    ms = res.lines,
    best = res.best;
  if (lv === 12 || best === "win" || best === "resign" || !ms.length)
    return best;
  if (lv <= 3 && Math.random() < [0, 0.62, 0.34, 0.18][lv]) {
    let all = legal(p).filter((m) => m.pieceType !== "king" || p.checked);
    if (all.length) return all[Math.floor(Math.random() * all.length)].usi;
  }
  let weight = [
    [0],
    [1, 1, 1, 1, -1],
    [0, -0.3, -0.4, 0, 2],
    [0, 0, 0, 0, 0.3, -4],
    [0, 0, 0, 0, 0, 4],
    [1, 0, 0, 0, 0, 0, 2, 1],
    [-1, -1, 0, 0, 2],
    [1, 1, 1, 1],
    [0, 2, 0, 0, 1],
    [0],
  ][style];
  let scale = [0, 660, 410, 310, 230, 160, 105, 65, 38, 18, 8, 3][lv],
    top = -Infinity,
    move = best;
  for (let row of ms) {
    let u = row.line[0],
      m = valid(p, u),
      feat = features(p, m),
      bias = feat.reduce((s, x, i) => s + x * (weight[i] || 0), 0);
    if (style === 9)
      bias =
        feat.reduce(
          (s, x, i) => s + x * ((profile.avg?.[i] || 0) - 0.25) * 2,
          0,
        ) + Math.min(4, profile.moves?.[u] || 0);
    if (style === 7 && r.current.ply < 60) bias = 0;
    if (
      style === 3 &&
      m.pieceType === "pawn" &&
      m.to.file === (p.color === "black" ? 2 : 8)
    )
      bias += 2;
    if (
      style === 4 &&
      m.pieceType === "pawn" &&
      m.to.file === (p.color === "black" ? 7 : 3)
    )
      bias += 1;
    let score =
      row.cp +
      Math.random() * scale +
      bias * Math.min(105, scale + 32) +
      (book[p.sfen]?.[u] || 0);
    if (score > top) {
      top = score;
      move = u;
    }
  }
  return move;
}
export function budget(lv, mode, remaining, critical) {
  let ms =
    [0, 100, 125, 150, 200, 240, 320, 520, 850, 1400, 2400, 4200, 6800][lv] *
    [0.44, 1, 2.6][mode];
  if (critical) ms *= 1.4;
  if (remaining != null)
    ms = Math.min(ms, Math.max(40, (remaining - 250) / 22));
  return Math.max(50, ms | 0);
}
