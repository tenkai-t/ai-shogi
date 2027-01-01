importScripts("engine/yaneuraou.k-p.js");
let engine, active;
onmessage = async ({ data: d }) => {
  if (d.stop) {
    if (active?.id === d.id) active.abort();
    return;
  }
  let ctrl = new AbortController();
  ctrl.id = d.id;
  active = ctrl;
  try {
    engine ??= Promise.all([
      import("./usi.mjs"),
      YaneuraOu_K_P({
        mainScriptUrlOrBlob: new URL("engine/yaneuraou.k-p.js", self.location)
          .href,
        locateFile: (f) => new URL("engine/" + f, self.location).href,
      }),
    ]).then(([{ USI }, e]) => new USI(e).init(d.threads, d.hash));
    let e = await engine;
    let result = await e.run({
      ...d,
      signal: ctrl.signal,
      progress: (info) => postMessage({ id: d.id, info }),
    });
    postMessage({ id: d.id, result });
  } catch (e) {
    postMessage({ id: d.id, error: String(e) });
  }
};
