import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { createRequire } from "node:module";
function hash(a) {
  return createHash("sha256").update(a).digest("hex");
}
export function decode() {
  const dir = new URL("../engine/hao/", import.meta.url),
    meta = JSON.parse(readFileSync(new URL("index.json", dir)));
  let dest = new Uint8Array(meta.size),
    pos = 0;
  for (const [part, sha] of meta.parts) {
    let file = readFileSync(new URL(part, dir));
    if (hash(file) !== sha) throw Error(part);
    let data = gunzipSync(file),
      n = data.length / 2;
    for (let i = 0; i < n; i++) {
      dest[pos++] = data[i];
      dest[pos++] = data[i + n];
    }
  }
  if (hash(dest) !== meta.sha) throw Error("model corrupt");
  return dest;
}
export async function hao() {
  let y = await createRequire(import.meta.url)(
    "../engine/yaneuraou.halfkp.noeval.js",
  )();
  y.FS.writeFile("nn.bin", decode());
  return y;
}
