// Decode the unmodified HalfKP network in the worker; cache only validated chunks.
const weightID =
  "1141d275bceec911156801f27303dc9ff5beb24f4f59144cc069306c59e80782";
const cacheName = "shogi-hao-" + weightID.slice(0, 16);
const base = new URL("./engine/hao/", import.meta.url);
async function check(data, expected) {
  const sha = await crypto.subtle.digest("SHA-256", data);
  if (
    Array.from(new Uint8Array(sha), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join("") !== expected
  )
    throw Error("モデルの照合に失敗しました");
}
export async function weights(progress, signal) {
  const info = await fetch(new URL("index.json", base), { signal }).then((r) =>
    r.json(),
  );
  if (
    info.sha !== weightID ||
    info.size !== 64217066 ||
    info.parts.length !== 21
  )
    throw Error("評価関数の版が違います");
  const cache = await caches.open(cacheName).catch(() => null);
  const bytes = new Uint8Array(info.size);
  let next = 0,
    done = 0;
  async function read() {
    while (next < info.parts.length) {
      const i = next++,
        [name, hash] = info.parts[i];
      const url = new URL(name, base);
      let decoded;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const hit = attempt ? null : await cache?.match(url);
          const response =
            hit ||
            (await fetch(url, {
              signal,
              cache: attempt ? "reload" : "default",
            }));
          if (!response.ok) throw Error("モデルを取得できません");
          const raw = await response.arrayBuffer();
          await check(raw, hash);
          if (!hit) await cache?.put(url, new Response(raw)).catch(() => {});
          decoded = new Uint8Array(
            await new Response(
              new Blob([raw])
                .stream()
                .pipeThrough(new DecompressionStream("gzip")),
            ).arrayBuffer(),
          );
          if (decoded.length !== Math.min(3200000, info.size - 3200000 * i))
            throw Error("データの長さが違います");
          break;
        } catch (e) {
          if (signal?.aborted || attempt) throw e;
        }
      }
      const n = decoded.length / 2;
      for (let k = 0, pos = i * 3200000; k < n; k++) {
        bytes[pos++] = decoded[k];
        bytes[pos++] = decoded[k + n];
      }
      progress(++done, info.parts.length);
    }
  }
  await Promise.all([read(), read(), read()]);
  await check(bytes, weightID);
  return bytes;
}
