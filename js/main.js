import { Game } from "./game.js";
import { parseDevPreview } from "./devPreview.js";

window.addEventListener("DOMContentLoaded", async () => {
  // También cubre los botones que se crean al recibir cada pedido.
  document.addEventListener("contextmenu", event => {
    if (event.target.closest("button, .btn, .scare-option") &&
        (event.pointerType === "touch" || window.matchMedia("(pointer: coarse)").matches)) {
      event.preventDefault();
    }
  });
  const preview = parseDevPreview();
  if (preview?.kind === "ending" || preview?.kind === "postcredits") {
    const { showEnding } = await import("./ending.js");
    document.getElementById("screen-menu").classList.remove("active");
    showEnding({
      night: preview.night,
      preview: preview.kind === "postcredits" && !preview.full,
      onExit: () => location.replace("./"),
    });
    return;
  }
  if (preview?.kind === "pizza") {
    const { showPizzaPreview } = await import("./devPizza.js");
    showPizzaPreview();
    return;
  }
  if (preview?.kind === "jumpscare") {
    // El visor no inicia el turno, sus controles ni el audio del menú.
    const { showJumpscarePreview } = await import("./devJumpscare.js");
    showJumpscarePreview();
    return;
  }
  new Game(preview);
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("Service worker no registrado:", err);
    });
  });
}
