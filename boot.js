window.boot = (async () => {
  if (!("serviceWorker" in navigator)) return;
  try {
    const sw = await navigator.serviceWorker.register("./sw.js");
    if (crossOriginIsolated) {
      sessionStorage.removeItem("tentei-reload");
      return;
    }
    if (sessionStorage.getItem("tentei-reload")) return;
    let finish;
    let controlled = new Promise((ok) => (finish = ok));
    if (!navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener("controllerchange", finish, {
        once: true,
      });
      await Promise.race([
        controlled,
        new Promise((ok) => setTimeout(ok, 45000)),
      ]);
    }
    if (navigator.serviceWorker.controller) {
      sessionStorage.setItem("tentei-reload", "1");
      location.reload();
      return new Promise(() => {});
    }
  } catch (e) {
    console.warn(e);
  }
})();
