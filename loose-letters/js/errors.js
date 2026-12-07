/** Affiche les erreurs directement dans la page (au lieu d'un écran vide). Partagé par les pages projets et générales. */
let shown = false;

export function showError(err) {
  console.error(err);
  if (shown) return;
  shown = true;
  const box = document.createElement("pre");
  box.style.cssText =
    "position:fixed;z-index:99999;left:12px;right:12px;bottom:12px;max-height:55vh;overflow:auto;margin:0;" +
    "padding:14px 16px;background:#fff;color:#b00020;font:12px/1.55 ui-monospace,Menlo,monospace;" +
    "white-space:pre-wrap;border-radius:10px;box-shadow:0 8px 40px rgba(0,0,0,.4)";
  box.textContent = "Loading error\n\n" + (err?.stack || err?.message || err);
  document.body.append(box);
}

export function installErrors() {
  addEventListener("error", (e) => showError(e.error || e.message));
  addEventListener("unhandledrejection", (e) => showError(e.reason));
}
