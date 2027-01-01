import * as T from "./shogi.mjs";
export { T };
export const B = "black",
  W = "white",
  opp = T.reverseColor,
  sq = T.Square.all,
  init = T.InitialPositionSFEN.STANDARD;
export const names = Object.fromEntries(
  T.pieceTypes.map((t) => [t, T.pieceTypeToStringForBoard(t)]),
);
export const title = (c) => (c === B ? "先手" : "後手");
export const fromSF = (s) => T.Position.newBySFEN(s);
export function legal(p, from, first = false) {
  let out = [];
  for (let f of from != null
    ? [from]
    : [
        ...p.board.listSquaresByColor(p.color),
        ...T.handPieceTypes.filter((t) => p.hand(p.color).count(t)),
      ]) {
    for (let to of sq) {
      if (p.board.at(to)?.color === p.color || p.board.at(to)?.type === "king")
        continue;
      let m = p.createMove(f, to);
      if (!m) continue;
      if (p.isValidMove(m)) out.push(m);
      if (
        f instanceof T.Square &&
        T.isPromotable(m.pieceType) &&
        (T.isPromotableRank(p.color, f.rank) ||
          T.isPromotableRank(p.color, to.rank)) &&
        p.isValidMove(m.withPromote())
      )
        out.push(m.withPromote());
      if (first && out.length) return out;
    }
  }
  return out;
}
export function valid(p, u) {
  if (!/^(?:[1-9][a-i]|[PLNSGBR]\*)[1-9][a-i]\+?$/.test(u)) return;
  let m = p.createMoveByUSI(u);
  if (m && p.board.at(m.to)?.type !== "king" && p.isValidMove(m)) return m;
}
export function record(g, n = g.moves.length) {
  let p = fromSF(g.start);
  if (
    !p ||
    !p.board.findKing(B) ||
    !p.board.findKing(W) ||
    p.board.isChecked(opp(p.color))
  )
    throw Error("局面を確認してください");
  let r = new T.Record(p);
  for (let [i, u] of g.moves.slice(0, n).entries()) {
    let m = valid(r.position, u);
    if (!m || !r.append(m)) throw Error("不正な手 " + (i + 1));
    r.current.setElapsedMs(g.times?.[i] || 0);
  }
  return r;
}
export function outcome(r) {
  let p = r.position;
  if (!legal(p, null, true).length)
    return { reason: p.checked ? "詰み" : "指し手なし", winner: opp(p.color) };
  if (r.repetition)
    return r.perpetualCheck
      ? { reason: "連続王手の千日手", winner: opp(r.perpetualCheck) }
      : { reason: "千日手", winner: null };
  if (r.current.ply >= 500 && !p.checked)
    return { reason: "持将棋（500手）", winner: null };
}
export function declaration(p, rule = 24) {
  return T.judgeJishogiDeclaration(
    rule == 27 ? "general27" : "general24",
    p,
    p.color,
  );
}
export function movesText(p, line) {
  let a = [],
    q = p.clone();
  for (let u of line) {
    let m = valid(q, u);
    if (!m) break;
    a.push(T.formatMove(q, m));
    q.doMove(m);
  }
  return a.join(" ");
}
export function safePos(s) {
  let p = fromSF(s);
  if (
    !p ||
    p.board.isChecked(opp(p.color)) ||
    [B, W].some(
      (c) =>
        p.board
          .listSquaresByColor(c)
          .filter((a) => p.board.at(a).type === "king").length !== 1,
    ) ||
    Object.values(T.countNotExistingPieces(p)).some((n) => n < 0)
  )
    throw Error("駒の配置が不正です");
  return p;
}
