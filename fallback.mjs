import { T, legal, fromSF, opp } from "./rules.mjs";
const price = {
  pawn: 100,
  lance: 290,
  knight: 315,
  silver: 460,
  gold: 545,
  bishop: 820,
  rook: 1010,
  king: 0,
  horse: 1060,
  dragon: 1270,
  promPawn: 560,
  promSilver: 550,
  promKnight: 530,
  promLance: 520,
};
function value(p, c) {
  let k = p.board.findKing(c),
    v = T.handPieceTypes.reduce(
      (s, t) => s + price[t] * p.hand(c).count(t) * 1.08,
      0,
    );
  for (let f of p.board.listSquaresByColor(c)) {
    let t = p.board.at(f).type;
    v +=
      price[t] +
      (t === "king" ? 0 : Math.abs(f.rank - (c === "black" ? 9 : 1)) * 4) +
      (t !== "king" &&
      Math.max(Math.abs(f.file - k.file), Math.abs(f.rank - k.rank)) <= 1
        ? 22
        : 0);
  }
  return v;
}
let end, nodes;
function search(p, d, a, b) {
  nodes++;
  let top = { cp: -31000, line: [] };
  if (!d || Date.now() > end)
    return {
      cp: Math.round(
        value(p, p.color) - value(p, opp(p.color)) - (p.checked ? 22 : 0),
      ),
      line: [],
    };
  let ms = legal(p).sort(
    (a, b) =>
      (price[b.capturedPieceType] || 0) - (price[a.capturedPieceType] || 0),
  );
  for (let m of ms) {
    p.doMove(m);
    let r = search(p, d - 1, -b, -a);
    p.undoMove(m);
    if (-r.cp > top.cp) top = { cp: -r.cp, line: [m.usi, ...r.line] };
    a = Math.max(a, top.cp);
    if (a >= b || Date.now() > end) break;
  }
  return top;
}
onmessage = ({ data: d }) => {
  nodes = 0;
  end = Date.now() + d.ms;
  let p = fromSF(d.sfen),
    all = legal(p),
    lines = [];
  for (let depth = 1; depth <= 5; depth++) {
    let a = [];
    for (let m of all) {
      p.doMove(m);
      let r = search(p, depth - 1, -32000, 32000);
      p.undoMove(m);
      a.push({ cp: -r.cp, depth, nodes, line: [m.usi, ...r.line], mate: 0 });
      if (Date.now() > end && lines.length) break;
    }
    if (a.length === all.length) lines = a.sort((a, b) => b.cp - a.cp);
    if (Date.now() > end) break;
  }
  postMessage({
    id: d.id,
    result: { best: lines[0]?.line[0], lines: lines.slice(0, d.pv) },
  });
};
