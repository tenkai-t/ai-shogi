let engine, active;
const base = new URL("engine/", self.location);
async function setup(d, notify, ctrl) {
  const heavy = d.model === "hao",
    path = heavy ? "yaneuraou.halfkp.noeval.js" : "yaneuraou.k-p.js";
  importScripts(new URL(path, base).href);
  const { USI } = await import("./usi.mjs");
  let bytes;
  if (heavy) {
    notify({ loading: "Háo を準備中…" });
    bytes = await (
      await import("./weights.mjs")
    ).weights(
      (i, n) => notify({ loading: "Háo を読込中　" + i + " / " + n }),
      ctrl.signal,
    );
  }
  notify({ loading: (heavy ? "Háo" : "水匠 Petite") + " を起動中…" });
  const factory = heavy ? YaneuraOu_HalfKP_noeval : YaneuraOu_K_P;
  const e = await factory({
    mainScriptUrlOrBlob: new URL(path, base).href,
    locateFile: (f) => new URL(f, base).href,
  });
  if (bytes) {
    e.FS.writeFile("nn.bin", bytes);
    bytes = null;
  }
  const core = await new USI(e).init(
    d.threads,
    d.hash,
    heavy ? { FV_SCALE: 20 } : {},
  );
  if (heavy) e.FS.unlink("nn.bin");
  return core;
}
onmessage = async ({ data: d }) => {
  if (d.stop) {
    if (active?.id === d.id) active.abort();
    return;
  }
  const ctrl = new AbortController();
  ctrl.id = d.id;
  active = ctrl;
  let progress = (info) => postMessage({ id: d.id, info });
  try {
    let e = await (engine ??= setup(d, progress, ctrl));
    if (ctrl.signal.aborted) return;
    progress({ ready: true });
    let result = await e.run({ ...d, signal: ctrl.signal, progress });
    postMessage({ id: d.id, result });
  } catch (e) {
    postMessage({ id: d.id, error: String(e) });
  }
};
