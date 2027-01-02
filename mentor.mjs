import { fromSF } from "./rules.mjs";
import { learnedMove } from "./learned.mjs";
onmessage = ({ data }) =>
  postMessage(learnedMove(fromSF(data.sfen), data.past));
