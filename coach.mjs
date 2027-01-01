import {
  B,
  W,
  T,
  opp,
  record,
  names,
  movesText,
  valid,
  legal,
} from "./rules.mjs";
import { analyse, features } from "./ai.mjs";
export const axes = [
  "序盤力",
  "中盤力",
  "終盤力",
  "攻撃力",
  "守備力",
  "読み",
  "詰将棋",
  "時間管理",
];
export function explain(p, line) {
  let q = p.clone(),
    m = valid(q, line[0]);
  if (!m) return "";
  let check = p.checked;
  let points = [];
  if (check)
    points.push(
      m.pieceType === "king"
        ? "王手を受けて玉を逃がします。"
        : m.capturedPieceType
          ? "王手をかけている駒を取ります。"
          : "相手の利きを遮って王手を防ぎます。",
    );
  else if (m.capturedPieceType)
    points.push(
      "相手の" +
        names[m.capturedPieceType] +
        "を取り、" +
        names[T.unpromotedPieceType(m.capturedPieceType)] +
        "を持ち駒にできます。",
    );
  if (m.promote)
    points.push(
      names[m.pieceType] +
        "を" +
        names[T.promotedPieceType(m.pieceType)] +
        "に成ります。",
    );
  q.doMove(m);
  if (q.checked)
    points.push(
      legal(q, null, true).length
        ? "王手をかけて、相手に受けを迫ります。"
        : "相手の玉に逃げ道も受ける手もありません。詰みです。",
    );
  if (!points.length) {
    let attacks = (before) =>
      before.board
        .listSquaresByColor(opp(p.color))
        .filter((s) => before.board.hasPower(s, p.color));
    let prev = attacks(p).map((s) => s.usi),
      fresh = attacks(q).filter((s) => !prev.includes(s.usi));
    if (fresh.length)
      points.push(
        "新たに相手の" +
          names[q.board.at(fresh[0]).type] +
          "に利きが届きます。",
      );
    else if (m.pieceType === "pawn")
      points.push(
        "歩を" +
          (m.from.file ? "進めて" : "打って") +
          m.to.file +
          "筋を押さえます。",
      );
    else
      points.push(
        names[m.pieceType] +
          "を" +
          m.to.file +
          "筋に" +
          (m.from.file ? "動かします。" : "打ちます。"),
      );
  }
  if (line.length > 1)
    points.push("相手の応手候補は" + movesText(q, [line[1]]) + "です。");
  return points.join("");
}
export async function review(g, signal, progress) {
  let r = record(g, 0),
    data = [],
    last;
  for (let i = 0; i <= g.moves.length; i++) {
    let p = r.position;
    let a = legal(p, null, true).length
      ? (await analyse(r, { ms: 210, pv: 2, mode: 1, rule: g.rule, signal }))
          .lines
      : [];
    if (signal.aborted) return;
    let cp = a[0]?.cp ?? -31999,
      side = p.color,
      score = side === B ? cp : -cp;
    if (last) {
      let loss = last.best === last.u ? 0 : Math.max(0, last.cp + cp);
      let label =
        last.best === last.u
          ? last.gap > 160
            ? "好手"
            : "最善手"
          : loss > 600
            ? "大悪手"
            : loss > 270
              ? "悪手"
              : loss > 110
                ? "疑問手"
                : loss <= 45
                  ? "好手"
                  : "次善候補";
      if (last.mate > 0 && cp > -30000) label = "詰みの見逃し";
      data.push({ ...last, loss, label, after: score });
      progress(i, data);
    }
    if (i === g.moves.length) break;
    let u = g.moves[i],
      m = valid(p, u),
      line = a[0]?.line || [u];
    last = {
      u,
      side,
      cp,
      score,
      line,
      best: line[0],
      mate: a[0]?.mate || 0,
      gap: a[1] ? cp - a[1].cp : 0,
      checked: p.checked,
      attack: features(p, m).slice(0, 3).some(Boolean),
      text: T.formatMove(p, m),
      s: p.sfen,
    };
    r.append(m);
  }
  return data;
}
export function profile(games) {
  let avg = Array(8).fill(0),
    moves = {},
    n = 0;
  for (let g of games.slice(0, 30)) {
    if (g.kind === "watch" || g.kind === "two") continue;
    let r = record(g, 0);
    for (let u of g.moves) {
      let m = valid(r.position, u);
      if (!m) break;
      if (m.color === g.side) {
        n++;
        moves[u] = (moves[u] || 0) + 1;
        features(r.position, m).forEach((v, i) => (avg[i] += v));
      }
      r.append(m);
    }
  }
  return { avg: avg.map((v) => v / (n || 1)), moves, n };
}
export function grade(g, data, quiz) {
  let mine = data.map((d, i) => ({ ...d, i })).filter((x) => x.side === g.side);
  let calc = (f) => {
    let a = mine.filter(f);
    return a.length
      ? Math.round(
          a.reduce((s, d) => s + 100 * Math.exp(-d.loss / 290), 0) / a.length,
        )
      : null;
  };
  return [
    calc((d) => d.i < 24),
    calc((d) => d.i >= 24 && d.i < 64),
    calc((d) => d.i >= 64),
    calc((d) => d.attack),
    calc((d) => d.checked || !d.attack),
    calc(() => true),
    quiz.total ? Math.round((100 * quiz.good) / quiz.total) : null,
    g.limit && mine.length
      ? Math.max(
          0,
          100 -
            Math.round(
              (Math.max(...mine.map((d) => g.times[d.i] || 0)) * 100) / g.limit,
            ),
        )
      : null,
  ];
}
export function radar(grades) {
  let xy = (i, r) => [
    155 + r * Math.sin((i * Math.PI) / 4),
    119 - r * Math.cos((i * Math.PI) / 4),
  ];
  let poly = (r, arr) =>
    '<polygon points="' +
    axes
      .map((_, i) => xy(i, arr ? (r * arr[i]) / 100 : r).join(","))
      .join(" ") +
    '" ' +
    (arr
      ? 'fill="#dfb46355" stroke="#ffd98f"'
      : 'fill="none" stroke="#506069"') +
    "/>";
  return (
    '<svg viewBox="0 0 310 245" width="100%">' +
    [21, 42, 63, 84].map((r) => poly(r)).join("") +
    poly(84, grades) +
    axes
      .map((a, i) => {
        let [x, y] = xy(i, 108);
        return (
          '<text x="' +
          x +
          '" y="' +
          (y + 4) +
          '" font-size="11" text-anchor="middle" fill="currentColor">' +
          a +
          " " +
          (grades[i] ?? "—") +
          "</text>"
        );
      })
      .join("") +
    "</svg>"
  );
}
