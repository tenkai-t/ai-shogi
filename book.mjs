import { init, fromSF, valid } from "./rules.mjs";
import { openings } from "./lessons.mjs";
let book = {};
for (let [, line] of openings) {
  let p = fromSF(init);
  for (let u of line.split(" ")) {
    let moves = (book[p.sfen] ??= {});
    moves[u] = (moves[u] || 0) + 12;
    p.doMove(valid(p, u));
  }
}
export default book;
