import { Game } from "./game.js";
import { parseDevPreview } from "./devPreview.js";

window.addEventListener("DOMContentLoaded", async () => {
  const preview = parseDevPreview();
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
