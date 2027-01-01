import { sq, B, T, names, opp, legal, title } from "./rules.mjs";
export const $ = (id) => document.getElementById(id);
export const glyph = {
  settings:
    "M3 6h4m4 0h10M3 18h10m4 0h4M3 12h9m4 0h5M7 4h4v4H7zM12 10h4v4h-4zM13 16h4v4h-4z",
  menu: "M3 5h18M3 12h18M3 19h18",
  undo: "M9 4L3 10l6 6M4 10h10a6 6 0 0 1 0 12h-3",
  hint: "M9 18h6M10 21h4M9 15C9 12 5 12 5 8a7 7 0 0 1 14 0c0 4-4 4-4 7z",
  flip: "M3 11a9 9 0 0 1 15-6l2 2M20 2v5h-5M21 13a9 9 0 0 1-15 6l-2-2M4 22v-5h5",
  book: "M12 6Q8 3 2 5v15q6-2 10 0 4-2 10 0V5q-6-2-10 1v14",
  record: "M5 3h14v18H5zM8 8h8m-8 4h8m-8 4h5",
  new: "M12 2l7 4 2 15H3L5 6zM12 8v9m-4-5h8",
  ai: "M3 19V7l5 4 4-8 4 8 5-4v12zM4 16h16",
  person: "M4 21a8 8 0 0 1 16 0M12 3a4.5 4.5 0 1 0 .01 0z",
  close: "M6 6l12 12M6 18L18 6",
  other: "M4 12h.2m7.7 0h.2m7.7 0h.2",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  pause: "M7 5v14M17 5v14",
  play: "M6 3l14 9-14 9z",
  temple: "M2 9l10-6 10 6M5 10h14M3 20h18M7 10v10m10-10v10m-5-10v10",
};
export const icon = (k) =>
  '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
  (k === "other" ? 4 : 1.75) +
  '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  glyph[k] +
  '"/></svg>';
export const themes = [
  "黄金の榧",
  "桜舞う春の庭園",
  "紅葉の和室",
  "雪夜の寺院",
  "月明かりの竹林",
  "黒檀と金箔",
  "天空の御殿",
];
export function scenery(n) {
  document.body.dataset.theme = n;
  if ($("scenery").children.length) return;
  for (let i = 0; i < 42; i++) {
    let b = document.createElement("i");
    b.style.cssText =
      "left:" +
      Math.random() * 100 +
      "%;top:" +
      Math.random() * 98 +
      "%;animation-delay:-" +
      Math.random() * 9 +
      "s;animation-duration:" +
      (6 + Math.random() * 8) +
      "s";
    $("scenery").append(b);
  }
}
export function grain() {
  let cv = document.createElement("canvas");
  cv.width = 900;
  cv.height = 900;
  let c = cv.getContext("2d"),
    seed = 379,
    rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  let im = c.createImageData(900, 900);
  for (let y = 0; y < 900; y++)
    for (let x = 0; x < 900; x++) {
      let u =
        x +
        7 * Math.sin(y * 0.005 + x * 0.008) +
        3 * Math.cos(y * 0.009 - x * 0.017) +
        1.3 * Math.sin(y * 0.012 + x * 0.03);
      let d =
        6 * Math.sin(0.063 * u) +
        4 * Math.sin(1.04 * u) +
        2 * Math.cos(2.65 * u) +
        3 * Math.sin(0.24 * u) +
        3 * Math.sin(0.017 * u) +
        (rand() - 0.5) * 13;
      let i = (x + 900 * y) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = 130 + d;
      im.data[i + 3] = 255;
    }
  c.putImageData(im, 0, 0);
  for (let j = 0; j < 450; j++) {
    let x = rand() * 900,
      y = rand() * 900;
    c.strokeStyle = "rgba(75,35,4," + (0.08 + rand() * 0.19) + ")";
    c.lineWidth = 0.35 + rand() * 0.7;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(
      x + rand() * 4 - 2,
      y + 65,
      x + rand() * 6 - 3,
      y + 40 + rand() * 260,
    );
    c.stroke();
  }
  document.documentElement.style.setProperty(
    "--grain",
    "url(" + cv.toDataURL("image/webp", 0.9) + ")",
  );
}
export function tile(t, c, rev = false) {
  let a = t === "king" && c !== "black" ? "王" : names[t];
  return (
    '<span class="piece ' +
    (rev ? "rev " : "") +
    (T.unpromotedPieceType(t) !== t ? "red " : "") +
    t +
    '"><span><b>' +
    a +
    "</b></span></span>"
  );
}
export const coord = (s) => s.file + "一二三四五六七八九"[s.rank - 1];
export function paintBoard(
  p,
  flipped,
  last,
  selected,
  targets,
  hint,
  tap,
  animate,
) {
  let top = flipped ? B : "white";
  $("files").innerHTML = (flipped ? "123456789" : "987654321")
    .split("")
    .map((x) => "<span>" + x + "</span>")
    .join("");
  $("ranks").innerHTML = (flipped ? "九八七六五四三二一" : "一二三四五六七八九")
    .split("")
    .map((x) => "<span>" + x + "</span>")
    .join("");
  let grid = $("grid");
  grid.replaceChildren();
  for (let i = 0; i < 81; i++) {
    let s = sq[flipped ? 80 - i : i],
      pc = p.board.at(s),
      b = document.createElement("button");
    let hit = targets?.some((m) => m.to.index === s.index);
    b.className =
      "cell " +
      (last?.to.index === s.index ? "last " + (animate ? "drop " : "") : "") +
      (last?.from.index === s.index ? "origin " : "") +
      (selected === s ? "selected " : "") +
      (hit ? (pc ? "take " : "dot ") : "") +
      (hint?.to.index === s.index ? "goal " : "") +
      (hint?.from.index === s.index ? "source " : "") +
      (p.checked && pc?.type === "king" && pc.color === p.color
        ? "danger "
        : "");
    b.dataset.s = s.usi;
    b.ariaLabel = coord(s) + (pc ? title(pc.color) + names[pc.type] : "");
    if (pc) b.innerHTML = tile(pc.type, pc.color, pc.color === top);
    if ([20, 23, 47, 50].includes(i)) b.innerHTML += "<i></i>";
    b.onclick = () => tap(s);
    grid.append(b);
  }
}
let ac;
export function unlock() {
  try {
    ac ??= new AudioContext();
    if (ac.state === "suspended") ac.resume();
  } catch {}
}
export function clickSound(deep = false) {
  if (!ac) return;
  let l = (ac.sampleRate * 0.12) | 0,
    buf = ac.createBuffer(1, l, ac.sampleRate),
    a = buf.getChannelData(0);
  for (let i = 0; i < l; i++) {
    let t = i / ac.sampleRate,
      u = t * (deep ? 0.78 : 1);
    a[i] =
      0.32 *
        (Math.sin(u * 6100) +
          0.42 * Math.sin(u * 17730) +
          0.26 * Math.sin(u * 2480)) *
        Math.exp(-52 * t) +
      (Math.random() - 0.5) * Math.exp(-205 * t);
  }
  let s = ac.createBufferSource();
  s.buffer = buf;
  s.connect(ac.destination);
  s.start();
}
