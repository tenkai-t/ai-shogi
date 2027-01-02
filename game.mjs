import {
  T,
  B,
  W,
  sq,
  opp,
  legal,
  valid,
  init,
  record,
  outcome,
  fromSF,
  safePos,
  declaration,
  names,
  title,
  movesText,
} from "./rules.mjs";
import {
  analyse,
  budget,
  engineName,
  canUseHao,
  resetModel,
  levels,
  styles,
  modes,
  pick,
} from "./ai.mjs";
import {
  icon,
  $,
  grain,
  scenery,
  themes,
  paintBoard,
  coord,
  tile,
  unlock,
  clickSound,
} from "./visual.mjs";
import { review, explain, profile, grade, axes, radar } from "./coach.mjs";
import puzzles from "./puzzles.mjs";
import { lessons, openings } from "./lessons.mjs";
import book from "./book.mjs";
await window.boot;
const db = "tentei.v1.";
const read = (k, f) => {
  try {
    return JSON.parse(localStorage.getItem(db + k)) ?? f;
  } catch {
    return f;
  }
};
const save = (k, v) => {
  try {
    localStorage.setItem(db + k, JSON.stringify(v));
  } catch {
    note("端末の空き容量を確認してください");
  }
};
const escape = (x) =>
  String(x).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const cfg = read("options", { theme: 0, sound: true, url: "", ponder: false });
const history = read("history", []),
  stats = read("stats", {
    wins: 0,
    region: 0,
    streak: 0,
    total: 0,
    good: 0,
    daily: "",
    exam: [],
  });
const kinds = {
  student: "独自学習AI",
  ai: "AI対局",
  two: "2人対戦",
  watch: "AI研究室",
  tour: "天下統一",
  dojo: "無限道場",
  exam: "棋力認定",
  turn: "逆転挑戦",
  quiz: "実戦問題",
  opening: "定跡練習",
  replay: "棋譜再生",
};
const regions =
  "北海道 東北 北陸 関東 甲信 東海 近畿 中国 四国 九州 沖縄 天守".split(" ");
const generals =
  "雪乃 隼人 八雲 伊織 楓 千景 宗近 蓮月 玄武 白夜 蒼龍 天帝".split(" ");
const forms = [1, 3, 4, 2, 5, 6, 7, 8, 4, 2, 1, 0];
const handi = [
  "平手",
  "香落ち",
  "角落ち",
  "飛車落ち",
  "二枚落ち",
  "四枚落ち",
  "六枚落ち",
  "八枚落ち",
  "十枚落ち",
];
const starts = [
  "STANDARD",
  "HANDICAP_LANCE",
  "HANDICAP_BISHOP",
  "HANDICAP_ROOK",
  ...[2, 4, 6, 8, 10].map((n) => "HANDICAP_" + n + "PIECES"),
].map((k) => T.InitialPositionSFEN[k]);
const base = {
  kind: "ai",
  start: init,
  side: B,
  lv: 5,
  style: 0,
  mode: 1,
  limit: 0,
  rule: 24,
  lv2: 6,
  style2: 1,
};
function newGame(opts = {}) {
  let g = {
    ...base,
    ...opts,
    id: Date.now(),
    moves: [],
    times: [],
    used: { black: 0, white: 0 },
    elapsed: 0,
    assisted: false,
    over: null,
  };
  g.flip = g.side === W;
  return g;
}
let g = read("current", newGame()),
  r = record(g),
  selected = null,
  targets = [],
  hint = null,
  paused = !!(g.moves.length && !g.over) || g.kind === "watch",
  busy = false,
  ctrl,
  brain,
  stamp = performance.now(),
  thinking = "",
  timer,
  showing = null,
  task,
  preview = null,
  auto,
  backGame = null,
  ponder;
const p = () => r.position;
const inProblem = () => ["quiz", "opening"].includes(g.kind);
const isBot = (c = p().color) =>
  !inProblem() &&
  g.kind !== "two" &&
  g.kind !== "replay" &&
  (g.kind === "watch" || c !== g.side);
const locked = () => paused || busy || g.over || showing || preview;
const today = () => new Date().toLocaleDateString("sv-SE");
function note(text) {
  if (panel.open) {
    box.querySelector(".inlineNote")?.remove();
    let d = document.createElement("p");
    d.className = "inlineNote";
    d.textContent = text;
    box.append(d);
    d.scrollIntoView({ block: "nearest" });
    return;
  }
  $("notice").textContent = text;
  $("notice").classList.add("up");
  clearTimeout(timer);
  timer = setTimeout(() => $("notice").classList.remove("up"), 2800);
}
function action(label, func, cls = "", ico) {
  let b = document.createElement("button");
  b.className = cls;
  b.innerHTML = (ico ? icon(ico) : "") + "<span>" + escape(label) + "</span>";
  b.onclick = func;
  return b;
}
function group(...buttons) {
  let div = document.createElement("div");
  div.className = "bar";
  div.append(...buttons);
  return div;
}
function text(t, tag = "p") {
  let d = document.createElement(tag);
  d.textContent = t;
  return d;
}
const panel = $("panel"),
  box = $("sheet");
function close() {
  task?.abort();
  task = null;
  panel.close();
}
function sheet(label, back) {
  close();
  let h = text(label, "h2");
  if (back) h.prepend(action("", back, "plain", "back"));
  let x = action("", close, "plain", "close");
  x.ariaLabel = "閉じる";
  h.append(x);
  box.replaceChildren(h);
  panel.showModal();
  panel.scrollTop = 0;
}
panel.oncancel = (e) => {
  e.preventDefault();
  close();
};
panel.onclick = (e) => {
  if (e.target === panel) {
    let b = panel.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      close();
  }
};
function ask(label, msg, fn, yes = "決定") {
  sheet(label);
  box.append(
    text(msg),
    group(
      action("戻る", close),
      action(
        yes,
        () => {
          close();
          fn();
        },
        "gold",
      ),
    ),
  );
}
function choose(label, values, idx, set) {
  let row = text(label, "label"),
    sel = document.createElement("select");
  values.forEach((v, i) => sel.add(new Option(v, i)));
  sel.selectedIndex = idx;
  sel.onchange = () => set(sel.selectedIndex);
  row.append(sel);
  box.append(row);
  return sel;
}
const levelTexts = levels.map((a, i) => "Lv." + (i + 1) + "　" + a);
function modelFor(level = g.lv) {
  if ((cfg.profile ?? 0) === 1 || g.mode === 0 || !canUseHao()) return "petite";
  return cfg.profile === 2 || g.mode === 2 || level >= 10 ? "hao" : "petite";
}
let loading = false;
function setup(kind = "ai", preset = {}) {
  sheet(kinds[kind] + "の設定", menu);
  let o = { ...base, ...read("prefs", {}), kind, ...preset };
  if (kind !== "two") {
    choose(
      kind === "watch" ? "先手の強さ" : "強さ",
      levelTexts,
      o.lv - 1,
      (i) => (o.lv = i + 1),
    );
    choose(
      kind === "watch" ? "先手の棋風" : "棋風",
      styles,
      o.style,
      (i) => (o.style = i),
    );
    if (kind === "watch") {
      choose("後手の強さ", levelTexts, o.lv2 - 1, (i) => (o.lv2 = i + 1));
      choose("後手の棋風", styles, o.style2, (i) => (o.style2 = i));
    }
    choose("思考モード", modes, o.mode, (i) => (o.mode = i));
    box.append(
      text(
        "Lv.12 天帝は手加減なし。天帝モードは長く読みます。" +
          (cfg.url
            ? "天帝モードは設定済みの演算先に局面を送ります。"
            : "現在は端末内で思考します。"),
      ),
    );
  }
  if (kind !== "two") {
    let description = text("");
    const refresh = () => {
      const heavy =
        o.mode !== 0 &&
        canUseHao() &&
        cfg.profile !== 1 &&
        (cfg.profile === 2 ||
          o.mode === 2 ||
          Math.max(o.lv, kind === "watch" ? o.lv2 : 0) >= 10);
      description.className = "modelBox";
      description.textContent =
        o.mode === 2 && cfg.url
          ? "天帝サーバー"
          : engineName() === "簡易探索"
            ? "この環境では簡易探索を使います。"
            : heavy
              ? "強化版 Háo　初回のみ約28 MBを取得します。軽量モードでは水匠を使います。"
              : "水匠 Petite　追加ダウンロードなし";
    };
    box
      .querySelectorAll("select")
      .forEach((el) => el.addEventListener("change", refresh));
    refresh();
    box.append(description);
  }
  if (!["watch", "two"].includes(kind))
    choose(
      "あなたの手番",
      ["先手", "後手", "振り駒"],
      o.side === B ? 0 : 1,
      (i) => (o.side = [B, W, "random"][i]),
    );
  else o.side = B;
  choose(
    "手合割",
    handi,
    Math.max(0, starts.indexOf(o.start)),
    (i) => (o.start = starts[i]),
  );
  choose(
    "持ち時間",
    ["無制限", "3分切れ負け", "10分切れ負け", "30分切れ負け"],
    [0, 180000, 600000, 1800000].indexOf(o.limit),
    (i) => (o.limit = [0, 180000, 600000, 1800000][i]),
  );
  choose(
    "入玉宣言",
    ["24点法", "27点法"],
    o.rule == 27 ? 1 : 0,
    (i) => (o.rule = i ? 27 : 24),
  );
  box.append(
    action(
      "対局開始",
      () => {
        if (o.side === "random") o.side = Math.random() < 0.5 ? B : W;
        let { lv, lv2, mode, style, style2, side, start, limit, rule } = o;
        save("prefs", {
          lv,
          lv2,
          mode,
          style,
          style2,
          side,
          start,
          limit,
          rule,
        });
        begin(newGame(o));
      },
      "gold wide",
      "new",
    ),
  );
}
function archive() {
  if (!g.moves.length || inProblem() || g.kind === "replay") return;
  let j = history.findIndex((a) => a.id === g.id);
  if (j >= 0) history.splice(j, 1);
  history.unshift(structuredClone(g));
  history.splice(50);
  save("history", history);
}
function cancel() {
  loading = false;
  ctrl?.abort();
  ctrl = null;
  ponder?.abort();
  ponder = null;
  busy = false;
  thinking = "";
  clearTimeout(auto);
}
function reset() {
  selected = null;
  targets = [];
  hint = null;
}
function begin(game, suspend = false) {
  cancel();
  close();
  if (!backGame && !inProblem() && g.kind !== "replay") {
    tick();
    archive();
    write();
  }
  if (inKind(game) && !backGame) backGame = g;
  if (!inKind(game)) backGame = null;
  g = game;
  r = record(g);
  paused = suspend;
  showing = null;
  preview = null;
  reset();
  brain = profile(history);
  stamp = performance.now();
  write();
  draw();
  go();
}
function inKind(a) {
  return ["quiz", "opening", "replay"].includes(a.kind);
}
function write() {
  if (!backGame) save("current", g);
}
function tick() {
  let now = performance.now();
  if (
    !paused &&
    !loading &&
    !g.over &&
    !showing &&
    !preview &&
    !inProblem() &&
    g.kind !== "replay"
  ) {
    g.elapsed += now - stamp;
    if (g.limit && left(p().color) <= 0) {
      stamp = now;
      finish("時間切れ", opp(p().color));
      return false;
    }
  }
  stamp = now;
  return true;
}
function left(c) {
  return g.limit - g.used[c] - (c === p().color ? g.elapsed : 0);
}
const clock = (c) => {
  let s = Math.max(0, Math.ceil(left(c) / 1000));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
setInterval(() => {
  if (g.over || paused || !g.limit) return;
  tick();
  for (let c of [B, W]) if ($("time" + c)) $("time" + c).textContent = clock(c);
}, 200);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !g.over && !paused && !inProblem()) {
    pause();
    write();
  }
});
window.addEventListener("pagehide", () => {
  tick();
  write();
});
document.addEventListener(
  "pointerdown",
  () => {
    if (cfg.sound) unlock();
  },
  { passive: true },
);
function pause() {
  if (!tick()) return;
  cancel();
  paused = !paused;
  reset();
  write();
  draw();
  if (!paused) go();
}
function lv(c) {
  return g.kind === "watch" && c === W ? g.lv2 : g.lv;
}
function style(c) {
  return g.kind === "watch" && c === W ? g.style2 : g.style;
}
function player(el, c, q) {
  let bot = isBot(c),
    active = q.color === c && !g.over;
  let who = inProblem()
    ? c === g.side
      ? "あなた"
      : "相手"
    : bot
      ? g.kind === "student"
        ? "学習AI"
        : g.general
          ? generals[g.lv - 1]
          : levels[lv(c) - 1]
      : ["two", "replay"].includes(g.kind)
        ? title(c)
        : "あなた";
  el.classList.toggle("active", !!active);
  el.innerHTML =
    '<div class="who">' +
    icon(bot ? "ai" : "person") +
    "<strong>" +
    who +
    "</strong>" +
    (bot
      ? g.kind === "student"
        ? "<em>v2</em>"
        : "<em>Lv." + lv(c) + "</em>"
      : "<em>" + title(c) + "</em>") +
    '</div><div class="hand"></div>' +
    (g.limit ? '<time id="time' + c + '">' + clock(c) + "</time>" : "");
  let hand = el.querySelector(".hand");
  for (let t of [...T.handPieceTypes].reverse()) {
    let n = q.hand(c).count(t);
    if (!n) continue;
    let b = action(
      "",
      () => {
        if (!locked() && c === p().color && !isBot()) select(t);
      },
      (selected === t && c === q.color ? "picked " : "") +
        (hint?.from === t && c === q.color ? "picked" : ""),
    );
    b.innerHTML = tile(t, c) + (n > 1 ? "<sup>" + n + "</sup>" : "");
    b.ariaLabel = title(c) + " 持ち駒 " + names[t] + n;
    hand.append(b);
  }
  if (!hand.children.length) hand.textContent = "持ち駒なし";
}
function status() {
  let desc = preview
    ? "未来盤面　" + preview.at + " / " + preview.line.length + " 手"
    : showing
      ? "棋譜　" + showing.i + " / " + g.moves.length + " 手"
      : g.over
        ? resultText()
        : paused
          ? "中断中"
          : inProblem()
            ? g.label + "　" + (g.moves.length + 1) + " 手目"
            : busy
              ? thinking || "AI 思考中…"
              : isBot()
                ? "AI 思考中…"
                : g.kind === "two"
                  ? title(p().color) + "の番です"
                  : "あなたの番です";
  $("status").textContent =
    (p().checked && !g.over && !showing && !preview ? "王手　" : "") + desc;
}
function draw(animate = false) {
  let view = preview?.r || showing?.r || r,
    q = view.position,
    last = view.current.move;
  let top = g.flip ? B : W;
  player($("north"), top, q);
  player($("south"), opp(top), q);
  paintBoard(
    q,
    g.flip,
    last?.to ? last : null,
    selected,
    targets,
    hint,
    tap,
    animate,
  );
  $("mode").innerHTML =
    "<span>" +
    kinds[g.kind] +
    (g.kind === "tour"
      ? " ・ " + regions[g.lv - 1]
      : g.kind === "ai"
        ? " ・ " + styles[g.style]
        : "") +
    "</span><span>" +
    view.current.ply +
    " 手" +
    (last?.to ? "　" + view.current.displayText : "") +
    "</span>";
  status();
  let tools = $("tools"),
    bar = $("bar"),
    extra = $("extra");
  tools.replaceChildren();
  bar.replaceChildren();
  extra.replaceChildren();
  if (showing || preview) {
    let v = preview || showing,
      idx = preview ? v.at : v.i,
      total = preview ? v.line.length : g.moves.length;
    tools.append(
      action("最初", () => seek(0)),
      action("戻る", () => seek(idx - 1), "", "back"),
      action("進む", () => seek(idx + 1), "", "next"),
      action("最後", () => seek(total)),
    );
    bar.append(
      action("盤を反転", flip),
      action(preview ? "予測を閉じる" : "棋譜を閉じる", exitView, "gold"),
    );
    if (preview) extra.append(text(movesText(fromSF(v.start), v.line)));
    else
      bar.prepend(
        action("ここから指す", () => {
          let a = newGame({ ...base, side: q.color });
          a.start = q.sfen;
          begin(a);
        }),
      );
    return;
  }
  if (inProblem()) {
    tools.append(
      action(
        "やり直す",
        () => problem(g.item, g.label, g.kind, g.exam),
        "",
        "undo",
      ),
      action("ヒント", hintMove, "", "hint"),
      action(
        "お手本",
        () => {
          if (!busy) {
            g.assisted = true;
            future(g.start, g.item.line);
          }
        },
        "",
        "play",
      ),
      action("終了", returnGame, "", "close"),
    );
    if (g.over)
      bar.append(
        action(
          "道場に戻る",
          () => {
            returnGame();
            learn();
          },
          "gold",
        ),
        action(g.kind === "opening" ? "定跡一覧" : "次の問題", () =>
          g.kind === "opening"
            ? openingList()
            : randomProblem(g.item.line.length),
        ),
      );
    return;
  }
  tools.append(
    action("待った", undo, "", "undo"),
    action("ヒント", hintMove, "", "hint"),
    action("棋譜", kifu, "", "record"),
    action("反転", flip, "", "flip"),
    action("その他", more, "", "other"),
  );
  tools.children[0].disabled =
    !g.moves.length || !!g.over || g.kind === "watch";
  tools.children[1].disabled = !!g.over || busy || paused;
  if (paused && !g.over)
    bar.append(
      action("対局を再開", pause, "gold", "play"),
      action("AI師匠", coach, "", "book"),
    );
  else if (g.kind === "watch" && !g.over)
    bar.append(action("一時停止", pause, "", "pause"));
  else bar.append(action("AI師匠", coach, "", "book"));
  bar.append(action("新規対局", () => setup(), "gold", "new"));
  if (g.over && ["dojo", "tour", "exam"].includes(g.kind))
    extra.append(action("次の挑戦へ", adventure, "wide"));
}
function returnGame() {
  let old = backGame || read("current", newGame());
  begin(old, !old.over && !!old.moves.length);
}
function flip() {
  g.flip = !g.flip;
  draw();
  write();
}
function select(f) {
  if (f === selected) {
    reset();
  } else {
    selected = f;
    targets = legal(p(), f);
    if (!targets.length) note("この駒は動かせません");
  }
  draw();
}
function tap(s) {
  if (locked() || isBot()) return;
  let ms = targets.filter((m) => m.to.index === s.index);
  if (ms.length > 1) {
    sheet("成りますか？");
    box.append(
      group(
        ...ms.reverse().map((m) =>
          action(
            m.promote ? "成る" : "成らない",
            () => {
              close();
              human(m);
            },
            m.promote ? "gold" : "",
          ),
        ),
      ),
    );
  } else if (ms.length) human(ms[0]);
  else if (p().board.at(s)?.color === p().color) select(s);
  else {
    reset();
    draw();
  }
}
function human(m) {
  if (locked()) return;
  if (inProblem()) {
    solve(m);
    return;
  }
  if (ponder?.move === m.usi) ponder.ready = true;
  else {
    ponder?.abort();
    ponder = null;
  }
  play(m);
}
function play(m) {
  if (!tick() || g.over || !m || !p().isValidMove(m)) return;
  let c = p().color;
  if (!r.append(m)) return;
  g.moves.push(m.usi);
  g.times.push(Math.round(g.elapsed));
  g.used[c] += g.elapsed;
  r.current.setElapsedMs(Math.round(g.elapsed));
  g.elapsed = 0;
  reset();
  busy = false;
  thinking = "";
  if (cfg.sound) clickSound(!!m.capturedPieceType);
  let end = outcome(r);
  if (end) {
    finish(end.reason, end.winner);
    return;
  }
  write();
  draw(true);
  if (p().checked) flash("王手");
  go();
}
function flash(s) {
  let e = $("flash");
  e.textContent = s;
  e.animate(
    [
      { opacity: 0, transform: "scale(.86)" },
      { opacity: 1, offset: 0.22 },
      { opacity: 1, offset: 0.62 },
      { opacity: 0 },
    ],
    { duration: 1000 },
  );
}
function resultText() {
  return (
    g.over.reason +
    (g.over.winner
      ? " ・ " +
        (g.kind === "two" || g.kind === "watch"
          ? title(g.over.winner)
          : g.over.winner === g.side
            ? "あなた"
            : "AI") +
        "の勝ち"
      : "")
  );
}
function finish(reason, winner = null) {
  if (g.over) return;
  cancel();
  reset();
  g.over = { reason, winner };
  let won = winner === g.side && !g.assisted;
  if (won && !isBot(g.side) && g.kind !== "two") stats.wins++;
  if (g.kind === "tour" && won && g.lv === stats.region + 1) stats.region++;
  if (g.kind === "dojo" && winner) stats.streak = won ? stats.streak + 1 : 0;
  if (g.kind === "exam") stats.exam.push(won ? g.lv : 0);
  save("stats", stats);
  archive();
  write();
  draw(true);
  flash(winner ? "終局" : "引分");
  sheet(resultText());
  box.append(
    text(
      g.moves.length +
        "手で終局。" +
        (g.assisted
          ? "ヒント・待ったを使ったため練習扱いです。"
          : "棋譜を端末に保存しました。"),
    ),
  );
  box.append(
    group(action("盤面に戻る", close), action("対局を分析", coach, "gold")),
  );
  if (["tour", "dojo", "exam"].includes(g.kind))
    box.append(action("挑戦の記録を見る", adventure, "wide"));
}
function undo() {
  if (!g.moves.length || g.over || g.kind === "watch") return;
  let n = g.kind === "two" ? 1 : isBot() ? 1 : 2;
  if (g.moves.length < n) return note("まだ戻せません");
  cancel();
  reset();
  g.assisted = true;
  for (let i = 0; i < n; i++) {
    r.goBack();
    r.removeNextMove();
    g.moves.pop();
    g.used[p().color] -= g.times.pop();
  }
  g.elapsed = 0;
  stamp = performance.now();
  write();
  draw();
}
function go() {
  if (!isBot() || paused || g.over || preview || showing || busy) return;
  busy = true;
  thinking = "AI 思考中…";
  draw();
  auto = setTimeout(botTurn, g.kind === "watch" ? 260 : 130);
}
async function botTurn() {
  let c = p().color,
    l = lv(c),
    strategy = style(c),
    token = (ctrl = new AbortController());
  if (declaration(p(), g.rule) === "win") return finish("入玉宣言", c);
  if (g.kind === "student") return runStudent(token);
  let ms = budget(
    l,
    g.mode,
    g.limit ? left(c) : null,
    p().checked || r.current.ply > 65,
  );
  let info = (d) => {
    if (ctrl === token) {
      if (d.fallback) note(d.loading);
      if (d.loading) {
        loading = true;
        thinking = d.loading;
        status();
        return;
      }
      if (loading) {
        stamp = performance.now();
        loading = false;
      }
      if (d.ready) {
        thinking = engineName() + "　思考中…";
        status();
        return;
      }
      thinking =
        (g.mode === 2 && cfg.url ? "天帝サーバー" : engineName()) +
        "　深さ " +
        d.depth +
        " ・ " +
        d.nodes.toLocaleString() +
        " 局面";
      status();
    }
  };
  let opts = {
    mode: g.mode,
    model: modelFor(g.kind === "watch" ? Math.max(g.lv, g.lv2) : l),
    rule: g.rule,
    url: cfg.url,
    signal: token.signal,
    ms,
    pv: l === 12 ? 1 : l < 5 ? 9 : strategy ? 5 : l > 8 ? 1 : 3,
    progress: info,
    nodes: [0, 200, 500, 1200, 2500, 5000, 11000, 26000, 65000][l] || 0,
  };
  try {
    if (ponder?.ready) {
      ponder.abort();
      ponder = null;
    }
    let a = await analyse(r, opts);
    if (ctrl !== token || token.signal.aborted) return;
    let u = pick(r, a, l, strategy, brain, book);
    if (u === "resign") return finish("AI投了", opp(c));
    if (u === "win" && declaration(p(), g.rule) === "draw")
      return finish("持将棋");
    let m = valid(p(), u);
    if (!m) throw Error("指し手を確認できません");
    let line = a.lines.find((v) => v.line[0] === u)?.line;
    play(m);
    if (
      cfg.ponder &&
      !isBot() &&
      !g.over &&
      line?.[1] &&
      !cfg.url &&
      valid(p(), line[1])
    ) {
      let q = record(g);
      q.append(valid(p(), line[1]));
      ponder = new AbortController();
      ponder.move = line[1];
      analyse(q, {
        mode: g.mode,
        model: modelFor(l),
        rule: g.rule,
        pv: 1,
        ms: Math.min(4000, ms),
        signal: ponder.signal,
      }).catch(() => {});
    }
  } catch (e) {
    if (!token.signal.aborted) {
      cancel();
      paused = true;
      draw();
      note(e.message + "。設定をご確認ください");
    }
  }
}
function suspend() {
  if (!paused && !g.over && !inProblem()) {
    pause();
  } else cancel();
}
function future(s, line) {
  close();
  suspend();
  reset();
  preview = { start: s, line, at: 0 };
  seek(1);
}
function seek(n) {
  if (preview) {
    let v = preview;
    v.at = Math.min(v.line.length, Math.max(0, n));
    v.r = record({ start: v.start, moves: v.line }, v.at);
  } else {
    showing.i = Math.max(0, Math.min(n, g.moves.length));
    showing.r = record(g, showing.i);
  }
  draw();
}
function replay(i) {
  close();
  suspend();
  reset();
  showing = {};
  seek(i);
}
function exitView() {
  preview = null;
  showing = null;
  if (g.kind === "replay") return returnGame();
  draw();
}
function hintMove() {
  if (g.over || busy) return;
  if (inProblem()) {
    g.assisted = true;
    hint = valid(p(), g.item.line[g.moves.length]);
    draw();
    note(movesText(p(), [hint.usi]));
    return;
  }
  consult();
}
function markHelp() {
  if (!g.over) {
    g.assisted = true;
    write();
  }
}
async function consult() {
  if (g.over) return coach();
  markHelp();
  suspend();
  sheet("AI師匠 ・ 次の一手", coach);
  let wait = text("候補手を読み比べています…");
  box.append(wait);
  let c = (task = new AbortController());
  try {
    let a = await analyse(r, {
      ms: 1100,
      model: modelFor(),
      mode: g.mode,
      progress: (d) => {
        if (d.loading) wait.textContent = d.loading;
      },
      pv: 3,
      signal: c.signal,
      rule: g.rule,
    });
    if (c.signal.aborted) return;
    wait.textContent = engineName() + " ／ 先手から見た評価値";
    for (let [i, row] of a.lines.entries()) {
      let u = row.line[0],
        cp = row.cp * (p().color === B ? 1 : -1);
      box.append(
        text(
          ["第一候補", "第二候補", "第三候補"][i] +
            "　" +
            movesText(p(), [u]) +
            "　" +
            signed(cp),
          "h3",
        ),
        text(explain(p(), row.line)),
        text(movesText(p(), row.line.slice(0, 7))),
      );
      box.append(
        group(
          action("盤に表示", () => {
            close();
            paused = false;
            stamp = performance.now();
            hint = valid(p(), u);
            draw();
            go();
          }),
          action("未来盤面", () => future(p().sfen, row.line), "gold"),
        ),
      );
    }
  } catch (e) {
    if (!c.signal.aborted) wait.textContent = e.message;
  }
}
function signed(cp) {
  return Math.abs(cp) > 30000
    ? (cp > 0 ? "先手" : "後手") + "詰み筋"
    : (cp > 0 ? "+" : "") + cp;
}
function coach() {
  sheet("AI師匠", menu);
  if (!g.over)
    box.append(action("次の一手 ・ 未来盤面", consult, "wide gold", "hint"));
  if (g.moves.length)
    box.append(action("全手を分析する", fullReview, "wide", "record"));
  let grades = stats.last || [null, null, null, null, null, null, null, null];
  grades[6] = stats.total ? Math.round((100 * stats.good) / stats.total) : null;
  let d = document.createElement("div");
  d.innerHTML = radar(grades);
  box.append(
    text("直近の分析と詰将棋の成績", "h3"),
    d,
    text(
      "指し手の評価損をもとにした独自の目安です。未計測は「—」。攻撃は王手・駒取り・敵陣への手、守備は受けや自陣での手を集計します。",
    ),
  );
  let min = grades.indexOf(Math.min(...grades.map((x) => x ?? Infinity)));
  if (min >= 0)
    box.append(
      action(
        axes[min] + "の練習へ",
        () =>
          min === 0
            ? openingList()
            : min === 6 || min === 2
              ? randomProblem(3)
              : stats.revisit?.length
                ? repeat()
                : learn(),
        "wide",
      ),
    );
  if (stats.revisit?.length)
    box.append(
      action("復習問題 " + stats.revisit.length + " 問", repeat, "wide"),
    );
}
function repeat() {
  let a = stats.revisit;
  problem(
    a[Math.floor(Math.random() * a.length)],
    "復習 ・ AIの第一候補を探そう",
  );
}
async function fullReview() {
  markHelp();
  suspend();
  sheet("対局分析", coach);
  let c = (task = new AbortController()),
    label = text("全手を再探索しています"),
    progress = document.createElement("progress");
  progress.max = g.moves.length;
  box.append(label, progress, text("分析を閉じると探索を中断します。"));
  try {
    let data = await review(g, c.signal, (i) => {
      label.textContent = i + " / " + g.moves.length + " 手";
      progress.value = i;
    });
    if (!data || c.signal.aborted) return;
    let side = data.filter((x) => x.side === g.side),
      worst = side.slice().sort((a, b) => b.loss - a.loss);
    if (g.kind !== "watch" && g.kind !== "two" && side.length) {
      stats.last = grade(g, data, stats);
      stats.revisit = worst
        .filter((x) => x.loss > 80 || x.mate > 0)
        .slice(0, 12)
        .map((x) => ({ s: x.s, line: [x.best] }));
      stats.mates = [];
      for (let x of side.filter((x) => x.mate > 0)) {
        let q = fromSF(x.s),
          a = [];
        for (let u of x.line) {
          let m = valid(q, u);
          if (!m) break;
          q.doMove(m);
          a.push(u);
          if (a.length % 2 && !q.checked) break;
          if (a.length % 2 && q.checked && !legal(q, null, true).length) {
            stats.mates.push({ s: x.s, line: a });
            break;
          }
        }
      }
      save("stats", stats);
    }
    sheet("対局分析", coach);
    let chart = document.createElement("div");
    chart.innerHTML =
      '<svg viewBox="0 0 320 130" width="100%"><path d="M0 65H320" stroke="#8397a2"/><polyline fill="none" stroke="#ffdc8a" stroke-width="2" points="' +
      [data[0].score, ...data.map((x) => x.after)]
        .map((cp, i) =>
          [(320 * i) / data.length, 65 - 58 * Math.tanh(cp / 1150)].join(","),
        )
        .join(" ") +
      '"/></svg>';
    box.append(
      text("上が先手有利、下が後手有利。数値は先手視点の探索評価です。"),
      chart,
    );
    if (side.length)
      box.append(
        text(
          title(g.side) +
            "の最善手一致率 " +
            Math.round(
              (100 * side.filter((x) => x.best === x.u).length) / side.length,
            ) +
            "％　平均評価損 " +
            Math.round(side.reduce((s, d) => s + d.loss, 0) / side.length),
        ),
      );
    let peak = data.reduce((a, b) => (b.loss > a.loss ? b : a));
    box.append(
      text("勝負の分かれ目 ・ " + (data.indexOf(peak) + 1) + "手目", "h3"),
      text(
        peak.text +
          "　" +
          peak.label +
          "　" +
          signed(peak.score) +
          " → " +
          signed(peak.after),
      ),
      action("推奨手順を再生", () => future(peak.s, peak.line), "wide gold"),
    );
    let gem = data
      .filter((x) => x.u === x.best)
      .sort((a, b) => b.gap - a.gap)[0];
    if (gem)
      box.append(
        text("神の一手 ・ " + gem.text, "h3"),
        text(explain(fromSF(gem.s), gem.line)),
        action("読み筋を見る", () => future(gem.s, gem.line), "wide"),
      );
    if (stats.revisit?.length)
      box.append(action("復習問題に挑戦", repeat, "wide"));
    for (let [i, d] of data.entries()) {
      let row = document.createElement("details");
      row.append(
        text(
          i + 1 + "　" + d.text + "　" + d.label + "　" + signed(d.after),
          "summary",
        ),
        text("推奨　" + movesText(fromSF(d.s), d.line.slice(0, 7))),
        text(explain(fromSF(d.s), d.line)),
        group(
          action("実戦", () => replay(i + 1)),
          action("推奨手順", () => future(d.s, d.line)),
        ),
      );
      box.append(row);
    }
  } catch (e) {
    if (!c.signal.aborted) label.textContent = e.message;
  }
}
function problem(item, label, kind = "quiz", exam = false) {
  begin(
    newGame({
      kind,
      start: item.s,
      side: fromSF(item.s).color,
      item,
      label,
      exam,
    }),
  );
}
function randomProblem(n) {
  let a = puzzles.filter((x) => x.line.length === n);
  if (!a.length) return learn();
  problem(a[Math.floor(Math.random() * a.length)], n + "手詰め");
}
function solve(m) {
  let a = g.item.line,
    i = g.moves.length;
  if (m.usi !== a[i]) {
    let q = p().clone();
    q.doMove(m);
    if (!(g.kind === "quiz" && q.checked && !legal(q, null, true).length)) {
      g.assisted = true;
      note("お手本とは違う手です。もう一度考えてみましょう");
      reset();
      draw();
      return;
    }
  }
  function advance(u) {
    let move = valid(p(), u);
    r.append(move);
    g.moves.push(u);
    if (cfg.sound) clickSound();
    reset();
    draw(true);
  }
  advance(m.usi);
  if (g.moves.length >= a.length || !legal(p(), null, true).length) {
    g.over = { reason: g.assisted ? "練習完了" : "正解！" };
    if (g.kind === "quiz" && !g.counted) {
      if (!g.label.startsWith("復習")) {
        stats.total++;
        if (!g.assisted) stats.good++;
      }
      if (g.label.startsWith("毎日")) stats.daily = today();
      if (g.exam) stats.exam.push(g.assisted ? 0 : a.length + 2);
      save("stats", stats);
      g.counted = true;
    }
    draw();
    flash(g.over.reason);
  } else {
    busy = true;
    auto = setTimeout(() => {
      busy = false;
      advance(a[i + 1]);
    }, 470);
  }
}
function learn() {
  sheet("学びの道場", menu);
  let n = Math.floor(Date.parse(today()) / 86400000) % puzzles.length,
    a = puzzles[n];
  box.append(
    action(
      "毎日の一局　" +
        a.line.length +
        "手詰め" +
        (stats.daily === today() ? "　済" : ""),
      () => problem(a, "毎日の一局 ・ " + a.line.length + "手詰め"),
      "gold wide",
    ),
  );
  box.append(
    text("実戦詰将棋", "h3"),
    text(
      "自己対局から選んだ30問。王手を続けてお手本の手順を当てましょう。別解がある局面もあります。",
    ),
  );
  for (let n of [1, 3, 5, 7, 9]) {
    let row = group(
      ...puzzles
        .filter((x) => x.line.length === n)
        .map((x, i) =>
          action("" + (i + 1), () =>
            problem(x, n + "手詰め 第" + (i + 1) + "問"),
          ),
        ),
    );
    row.prepend(text(n + "手", "span"));
    box.append(row);
  }
  box.append(
    action("定跡トレーニング", openingList, "wide"),
    action("逆転チャレンジ", reverseGame, "wide"),
  );
  for (let a of stats.mates || [])
    box.append(
      action(
        "あなたの実戦から ・ " + a.line.length + "手の詰み筋",
        () => problem(a, "実戦の詰み筋"),
        "wide",
      ),
    );
  if (stats.revisit?.length)
    box.append(action("あなたの復習問題", repeat, "wide"));
  for (let [name, body] of lessons) {
    let d = document.createElement("details");
    d.append(text(name, "summary"));
    for (let s of body) d.append(text(s));
    box.append(d);
  }
}
function openingList() {
  sheet("定跡トレーニング", learn);
  for (let [name, seq, desc] of openings) {
    let a = { s: init, line: seq.split(" ") };
    box.append(
      text(name, "h3"),
      text(desc),
      text(movesText(fromSF(init), a.line)),
      group(
        action("お手本", () => future(init, a.line)),
        action("先手で練習", () => problem(a, name, "opening"), "gold"),
      ),
    );
  }
}
function reverseGame() {
  let a = puzzles.filter((x) => x.line.length >= 5),
    q = a[Math.floor(Math.random() * a.length)];
  begin(newGame({ kind: "turn", start: q.s, lv: 9, limit: 60000 }));
  note("一分勝負。実戦の終盤から詰みを見つけましょう");
}
function adventure() {
  sheet("天下統一 ・ 挑戦", menu);
  box.append(
    text("天下統一　" + stats.region + " / 12 地域", "h3"),
    text(
      "各地の棋神十二将を順番に倒しましょう。ヒント・待った・分析を使うと練習扱いです。",
    ),
  );
  generals.forEach((name, i) => {
    let b = action(
      (i < stats.region ? "済　" : "") +
        regions[i] +
        "　" +
        name +
        "　" +
        styles[forms[i]] +
        "　Lv." +
        (i + 1),
      () =>
        begin(
          newGame({ general: true, kind: "tour", lv: i + 1, style: forms[i] }),
        ),
      i === stats.region ? "gold wide" : "wide",
    );
    b.disabled = i > stats.region;
    box.append(b);
  });
  box.append(
    text("無限道場 ・ " + stats.streak + "連勝", "h3"),
    text("勝つとレベルが上がり、天帝に達した後は持ち時間が短くなります。"),
    action(
      "道場に挑む",
      () =>
        begin(
          newGame({
            kind: "dojo",
            lv: Math.min(12, 1 + stats.streak),
            limit:
              stats.streak >= 11
                ? Math.max(30000, 300000 - (stats.streak - 11) * 20000)
                : 0,
          }),
        ),
      "wide",
    ),
  );
  let step = stats.exam.length % 6,
    results = stats.exam.slice(
      stats.exam.length - step - 6,
      stats.exam.length - step,
    ),
    sum = results.reduce((s, x) => s + x, 0);
  box.append(
    text("棋力認定試験　" + step + " / 6", "h3"),
    text(
      "3回の実戦と3問の詰将棋による独自認定。公的な段級位とは別の目安です。",
    ),
  );
  if (stats.exam.length >= 6)
    box.append(
      text(
        "前回の認定　" +
          ["見習い", "武士", "剣豪", "達人", "将軍", "棋神"][
            Math.min(5, Math.floor(sum / 6))
          ],
      ),
    );
  box.append(
    action(
      step % 2 ? "認定問題に挑戦" : "認定対局を開始",
      () => {
        if (step % 2) {
          let a = puzzles.filter((x) => x.line.length === step);
          problem(
            a[Math.floor(Math.random() * a.length)],
            "認定 ・ " + step + "手詰め",
            "quiz",
            true,
          );
        } else
          begin(newGame({ kind: "exam", lv: 2 + step * 2, limit: 600000 }));
      },
      "wide gold",
    ),
  );
}
function more() {
  sheet("対局メニュー", menu);
  box.append(
    group(
      action(paused ? "再開" : "中断", () => {
        close();
        pause();
      }),
      action("棋譜", kifu),
    ),
  );
  if (!g.over && !inProblem() && g.kind !== "watch") {
    box.append(
      action(
        "入玉宣言 ・ " + g.rule + "点法",
        () => {
          if (isBot() || paused) return note("自分の手番で宣言できます");
          ask(
            "入玉宣言",
            "条件を満たさない場合は反則負けになります。",
            () => {
              if (!tick() || g.over || isBot()) return;
              let d = declaration(p(), g.rule);
              finish(
                d === "draw"
                  ? "持将棋"
                  : d === "lose"
                    ? "宣言失敗"
                    : "入玉勝ち",
                d === "draw" ? null : d === "win" ? p().color : opp(p().color),
              );
            },
            "宣言する",
          );
        },
        "wide",
      ),
    );
    if (g.kind === "two")
      box.append(
        action(
          "持将棋の合意",
          () =>
            ask(
              "両者の合意",
              "双方の玉が敵陣に入り、両者が合意した場合に点数を判定します。",
              () => {
                if (
                  ![B, W].every((c) =>
                    T.isPromotableRank(c, p().board.findKing(c).rank),
                  )
                )
                  return note("双方の入玉が必要です");
                finish(
                  "持将棋の合意",
                  T.countJishogiPoint(p(), B) < 24
                    ? W
                    : T.countJishogiPoint(p(), W) < 24
                      ? B
                      : null,
                );
              },
            ),
          "wide",
        ),
      );
    let loser = g.kind === "two" ? p().color : g.side;
    box.append(
      action(
        "投了",
        () =>
          ask(
            "投了しますか？",
            "対局を終えて棋譜を保存します。",
            () => finish("投了", opp(loser)),
            "投了する",
          ),
        "wide warn",
      ),
    );
  }
  box.append(
    action("盤面・音・AI設定", options, "wide", "settings"),
    action("学びの道場", learn, "wide", "temple"),
  );
}
function download(name, body) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([body], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function kifu() {
  sheet("棋譜 ・ 保存と再生", menu);
  box.append(
    group(
      ...["KIF", "CSA", "SFEN"].map((fmt) =>
        action(fmt, () =>
          download(
            "tentei." + fmt.toLowerCase(),
            fmt === "SFEN" ? p().sfen : T["export" + fmt](r),
          ),
        ),
      ),
    ),
  );
  box.append(action("保存した対局 ・ 棋譜の読込", library, "wide"));
  box.append(action("開始局面", () => replay(0), "wide"));
  for (let n of r.moves.slice(1))
    box.append(
      action(
        n.ply +
          "　" +
          n.displayText +
          "　" +
          Math.round(n.elapsedMs / 1000) +
          "秒",
        () => replay(n.ply),
        "wide",
      ),
    );
}
function library() {
  sheet("棋譜庫", menu);
  box.append(text("新しい順に50局を端末に保存。中断した対局は再開できます。"));
  for (let a of history) {
    let row = action(
      new Date(a.id).toLocaleDateString("ja-JP") +
        "　" +
        kinds[a.kind] +
        "　" +
        a.moves.length +
        "手　" +
        (a.over?.reason || "中断"),
      () => begin(structuredClone(a), !a.over),
      "wide",
    );
    box.append(row);
  }
  let area = document.createElement("textarea");
  area.placeholder = "KIF・CSA・SFEN を貼り付け";
  let f = document.createElement("input");
  f.type = "file";
  f.onchange = async () => {
    let file = f.files[0];
    if (file && file.size < 3000000) area.value = await file.text();
  };
  box.append(
    text("棋譜・局面の読み込み", "h3"),
    f,
    area,
    action(
      "読み込む",
      () => {
        try {
          let s = area.value.trim().replace(/^sfen /, "");
          if (T.Position.isValidSFEN(s)) {
            let p = safePos(s);
            begin(newGame({ start: p.sfen, side: p.color }), true);
            return;
          }
          let a = /^(?:V\d|PI|P1|N[+-])/m.test(s)
            ? T.importCSA(s)
            : T.importKIF(s);
          if (a instanceof Error || !a.length) throw Error();
          let moves = a.moves
            .slice(1)
            .map((n) => n.move.usi)
            .filter(Boolean);
          if (!moves.length || moves.length > 1000) throw Error();
          let z = newGame({
            kind: "replay",
            start: safePos(a.initialPosition.sfen).sfen,
          });
          z.moves = moves;
          record(z);
          begin(z, true);
          replay(0);
        } catch {
          note("棋譜の形式や指し手をご確認ください");
        }
      },
      "wide gold",
    ),
  );
  box.append(
    action(
      "棋譜を一括バックアップ",
      () => download("tentei-backup.json", JSON.stringify([g, ...history])),
      "wide",
    ),
  );
  box.append(
    action(
      "バックアップを追加復元",
      () => {
        try {
          let a = JSON.parse(area.value);
          if (!Array.isArray(a) || a.length > 51) throw Error();
          let restored = a.map((v) => {
            let z = newGame({ kind: "two", start: safePos(v.start).sfen });
            if (!Array.isArray(v.moves) || v.moves.length > 1000) throw Error();
            z.moves = v.moves.map((u) => String(u));
            z.times = z.moves.map(() => 0);
            record(z);
            return z;
          });
          history.unshift(...restored);
          history.splice(50);
          save("history", history);
          library();
        } catch {
          note("バックアップJSONを上の欄に読み込んでください");
        }
      },
      "wide",
    ),
  );
}
function options() {
  sheet("環境設定", menu);
  choose("盤面", themes, cfg.theme, (i) => {
    cfg.theme = i;
    scenery(i);
    save("options", cfg);
  });
  choose("駒音", ["なし", "あり"], +cfg.sound, (i) => {
    cfg.sound = !!i;
    save("options", cfg);
    if (i) {
      unlock();
      clickSound();
    }
  });
  choose("相手番の先読み", ["なし", "あり"], +cfg.ponder, (i) => {
    cfg.ponder = !!i;
    save("options", cfg);
  });
  choose(
    "評価関数",
    ["自動", "水匠 Petite", "Háo 優先"],
    cfg.profile ?? 0,
    (i) => {
      cfg.profile = i;
      save("options", cfg);
      if (!busy && !ponder) resetModel();
    },
  );
  box.append(
    text("端末内の将棋AI", "h3"),
    text(
      engineName() === "簡易探索"
        ? "現在は互換用AIです。通常のブラウザで再読み込みしてください。"
        : "自動ではLv.10以上と天帝モードでHáo（初回約28 MB）を使います。軽量モードは常に水匠 Petite。軽量は最大1、本格は2、天帝は4スレッドです。先読みを切ると消費電力を抑えられます。",
    ),
  );
  let url = document.createElement("input");
  url.placeholder = "https://…/think";
  url.value = cfg.url;
  url.type = "url";
  box.append(
    text("天帝モード用サーバー（任意）", "h3"),
    text(
      "空欄なら端末で計算します。設定時は天帝モードの局面と指し手を入力先に送ります。ご自身のサーバーを指定してください。",
    ),
    url,
    action(
      "演算先を保存",
      () => {
        if (url.value && !/^https:\/\//.test(url.value))
          return note("HTTPS のURLを指定してください");
        cfg.url = url.value;
        save("options", cfg);
        close();
      },
      "wide",
    ),
    text("天帝将棋　v2.0 ／ 棋力は独自の12段階です。"),
  );
  let link = document.createElement("a");
  link.href = "https://github.com/tenkai-t/ai-shogi";
  link.textContent = "ソース・利用条件・検証記録";
  link.target = "_blank";
  box.append(link);
}
function lab() {
  sheet("AI研究室", menu);
  let b = profile(history);
  box.append(
    action("AI同士を対局させる", () => setup("watch"), "wide gold", "ai"),
    action(
      "独自学習AI v2 と対局",
      () => begin(newGame({ kind: "student" })),
      "wide",
      "new",
    ),
    text(
      "自己対局の指し手を学んだ練習相手です。1手先を評価します。最も強い設定は新規対局のLv.12・天帝です。",
    ),
    action("端末の動作テスト", diagnostics, "wide", "settings"),
    text("自分AI　" + b.n + " 手を集計", "h3"),
    text(
      "直近30局のあなたの指し手から、王手・駒取り・攻め・守りなどの傾向とよく指す手を集計し、候補手の選択に反映します。Lv.12では棋力を優先します。",
    ),
  );
  if (b.n)
    box.append(
      text(
        "王手 " +
          Math.round(100 * b.avg[0]) +
          "％　駒取り " +
          Math.round(100 * b.avg[1]) +
          "％　成り " +
          Math.round(100 * b.avg[3]) +
          "％",
      ),
    );
  box.append(
    action(
      "自分AIと対戦",
      () =>
        b.n
          ? setup("ai", { style: 9, lv: 6 })
          : note("まずAIと1局指してみましょう"),
      "wide",
    ),
  );
  box.append(
    action("棋譜を分析", coach, "wide"),
    action("思考モードの設定", options, "wide"),
  );
}
function menu() {
  sheet("天帝将棋");
  for (let [label, fn, ico] of [
    ["AI対局", () => setup(), "ai"],
    ["2人対戦", () => setup("two"), "person"],
    ["天下統一・無限道場・棋力認定", adventure, "temple"],
    ["詰将棋・定跡・毎日の一局", learn, "book"],
    ["AI研究室・自分AI", lab, "hint"],
    ["保存した対局・棋譜の読込", library, "record"],
    ["環境設定", options, "settings"],
  ])
    box.append(action(label, fn, "wide", ico));
  if (backGame) box.append(action("元の対局へ戻る", returnGame, "wide gold"));
}
$("home").onclick = menu;
$("right").append(
  action("道場", learn, "plain", "temple"),
  action("メニュー", menu, "plain", "menu"),
);
scenery(cfg.theme);
grain();
brain = profile(history);
draw();
go();
function runStudent(token) {
  const w = new Worker("./mentor.mjs", { type: "module" });
  let past = [];
  const view = record(g, 0);
  for (let u of g.moves) {
    past.push(view.position.sfen.split(" ").slice(0, 3).join(" "));
    view.append(valid(view.position, u));
  }
  token.signal.addEventListener("abort", () => w.terminate(), { once: true });
  w.onmessage = (e) => {
    w.terminate();
    if (ctrl !== token || g.over) return;
    let m = valid(p(), e.data);
    if (m) play(m);
    else {
      cancel();
      paused = true;
      draw();
      note("指し手を取得できませんでした");
    }
  };
  w.onerror = () => {
    if (ctrl === token) {
      cancel();
      paused = true;
      draw();
      note("学習AIを読み込めませんでした");
    }
  };
  w.postMessage({ sfen: p().sfen, past });
}
function diagnostics() {
  if (inProblem()) return note("問題を終了してから計測できます");
  suspend();
  sheet("端末の動作テスト", lab);
  let mode = 0,
    duration = 10;
  box.append(
    text(
      "4つの局面を繰り返し読み、速度を記録します。計測中は対局を中断します。",
    ),
  );
  const choice = choose(
    "設定",
    ["軽量・水匠", "本格・水匠", "天帝・Háo"],
    mode,
    (i) => (mode = i),
  );
  const time = choose(
    "計測時間",
    ["10秒", "1分", "3分"],
    0,
    (i) => (duration = [10, 60, 180][i]),
  );
  box.append(
    text(
      "Háoは初回に約28 MB取得します。温度は自動取得できません。電池残量は手入力もできます。",
    ),
  );
  function input(label, ph) {
    let row = text(label, "label"),
      field = document.createElement("input");
    field.placeholder = ph;
    row.append(field);
    box.append(row);
    return field;
  }
  let previous = read("bench", null);
  const first = input("開始時の残量", "任意・％");
  let bar = document.createElement("progress"),
    msg = text("");
  bar.max = 1;
  bar.value = 0;
  const summary = (t) =>
    t.model +
    "　" +
    t.seconds +
    "秒 ／ 平均 " +
    t.mean.toLocaleString() +
    " 局面/秒" +
    (t.initial && t.final
      ? " ／ 序盤 " +
        t.initial.toLocaleString() +
        " → 終盤 " +
        t.final.toLocaleString()
      : "");
  let start = action(
    "計測を開始",
    async () => {
      if (mode === 2 && !canUseHao())
        return note("この環境ではHáoを利用できません");
      let c = (task = new AbortController());
      start.disabled = choice.disabled = time.disabled = first.disabled = true;
      const hide = () => {
        if (document.hidden) c.abort();
      };
      document.addEventListener("visibilitychange", hide);
      msg.textContent = "準備中…";
      try {
        const battery = async () => {
          try {
            let b = await navigator.getBattery?.();
            return b
              ? { percent: Math.round(b.level * 100), charging: b.charging }
              : null;
          } catch {
            return null;
          }
        };
        const suite = [
          "7g7f 3c3d",
          "2g2f 8c8d 2f2e 8d8e",
          "7g7f 3c3d 8h2b+ 3a2b",
          "7g7f 3c3d 6g6f 8c8d 2h6h",
        ].map((line) => record({ start: init, moves: line.split(" ") }));
        const sample = async (i) => {
          let pos = suite[i % suite.length],
            a = await analyse(pos, {
              mode,
              model: mode === 2 ? "hao" : "petite",
              signal: c.signal,
              ms: 700,
              pv: 1,
              progress: (d) => {
                if (d.loading) msg.textContent = d.loading;
              },
            });
          if (!valid(pos.position, a.best) || !a.lines[0]?.nps)
            throw Error("速度を取得できません");
          return a.lines[0].nps;
        };
        await sample(0);
        if (mode === 2 && !engineName().includes("Háo"))
          throw Error("Háo を読み込めませんでした");
        const t = performance.now(),
          before = await battery(),
          samples = [];
        let elapsed = 0;
        while (elapsed < duration) {
          if (c.signal.aborted || document.hidden) throw Error("計測中断");
          const nps = await sample(samples.length);
          samples.push(nps);
          elapsed = (performance.now() - t) / 1000;
          msg.textContent =
            Math.floor(elapsed) +
            " / " +
            duration +
            "秒　" +
            Math.round(nps / 1000) +
            " 千局面/秒";
          bar.value = elapsed / duration;
        }
        const lastBattery = await battery(),
          n = Math.min(4, Math.floor(samples.length / 2)),
          avg = (a) => Math.round(a.reduce((s, x) => s + x, 0) / a.length);
        const data = {
          time: new Date().toISOString(),
          model: engineName(),
          mode,
          seconds: Math.round(elapsed),
          first: before,
          last: lastBattery,
          mean: avg(samples),
          initial: n ? avg(samples.slice(0, n)) : null,
          final: n ? avg(samples.slice(-n)) : null,
          samples,
        };
        if (c.signal.aborted) return;
        msg.textContent = summary(data);
        bar.value = 1;
        box.append(text("電池・温度の記録", "h3"));
        const format = (b) =>
          b ? b.percent + "％" + (b.charging ? "（充電中）" : "") : "取得不可";
        box.append(
          text("自動取得　" + format(data.first) + " → " + format(data.last)),
        );
        let last = input("終了時の残量", "任意・％"),
          heat = input("端末の状態", "任意・体感や実測値");
        let persist = () => {
          for (let field of [first, last])
            if (
              field.value.trim() &&
              (!Number.isFinite(+field.value) ||
                +field.value < 0 ||
                +field.value > 100)
            )
              return note("残量は0〜100で入力してください");
          data.manual = {
            start: first.value,
            end: last.value,
            thermal: heat.value,
          };
          save("bench", data);
          download("tentei-device.json", JSON.stringify(data, null, 2));
        };
        save("bench", data);
        box.append(
          action("記録をJSONで保存", persist, "gold wide"),
          action("再計測", diagnostics, "wide"),
        );
        bar.scrollIntoView({ block: "center" });
      } catch (e) {
        if (box.contains(msg)) {
          msg.textContent = c.signal.aborted ? "計測を中止しました" : e.message;
          start.disabled =
            choice.disabled =
            time.disabled =
            first.disabled =
              false;
        }
      } finally {
        document.removeEventListener("visibilitychange", hide);
      }
    },
    "wide gold",
  );
  box.append(
    start,
    bar,
    msg,
    text("画面を閉じると停止します。記録は端末内だけに保存されます。"),
  );
  if (previous) box.append(text("前回の計測", "h3"), text(summary(previous)));
}
