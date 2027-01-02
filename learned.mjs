import { coefficients } from "./policy.mjs";
import { legal, opp } from "./rules.mjs";
const material = {
  pawn: 1,
  lance: 3,
  knight: 3,
  silver: 4.5,
  gold: 5.5,
  bishop: 8,
  rook: 10,
  king: 0,
  promPawn: 5.5,
  promLance: 5.5,
  promKnight: 5.5,
  promSilver: 5.5,
  horse: 10.5,
  dragon: 12,
};
const distance = (a, b) =>
  Math.max(Math.abs(a.rank - b.rank), Math.abs(a.file - b.file));
export function policyScore(p, m) {
  const side = p.color,
    our = p.board.findKing(side),
    their = p.board.findKing(opp(side)),
    d = m.to,
    s = m.from;
  const drop = typeof s === "string",
    t = m.pieceType,
    cap = material[m.capturedPieceType] || 0,
    v = material[t];
  const qpos = p.clone();
  qpos.doMove(m);
  const q = material[qpos.board.at(d).type],
    check = qpos.checked;
  if (check && !legal(qpos, null, true).length) return 1e6;
  let take = false;
  for (let from of qpos.board.listSquaresByColor(qpos.color)) {
    let r = qpos.createMove(from, d);
    if (r && (qpos.isValidMove(r) || qpos.isValidMove(r.withPromote()))) {
      take = true;
      break;
    }
  }
  let general = t === "gold" || t === "silver",
    major = ["rook", "dragon", "bishop", "horse"].includes(t);
  const a = [
    cap,
    cap > 0,
    q - v,
    m.promote,
    drop,
    v,
    check,
    take,
    take * q,
    take * (cap - q),
    t === "king",
    t === "pawn",
    major,
    general,
    distance(d, our) <= 1,
    distance(d, their) <= 1,
    distance(d, their),
    distance(d, our),
    drop && check,
    drop * q,
    check && take,
    m.promote && take,
    general && distance(d, our) <= 1,
    !drop && distance(s, their) > distance(d, their),
    major && take,
  ];
  return a.reduce((v, f, i) => v + Number(f) * coefficients[i], 0);
}
export function learnedMove(p, past = []) {
  let choices = legal(p).map((m) => {
    let value = policyScore(p, m),
      q = p.clone();
    q.doMove(m);
    if (past.includes(q.sfen.split(" ").slice(0, 3).join(" "))) value -= 10000;
    return { u: m.usi, value };
  });
  return choices.sort((a, b) => b.value - a.value)[0]?.u || "resign";
}
