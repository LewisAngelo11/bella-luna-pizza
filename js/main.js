import { Game } from "./game.js";
import { DEV_MENU_URL, isDevHost, parseDevPreview } from "./devPreview.js";

function bindDeveloperShortcut() {
  const menu = document.getElementById("screen-menu");
  const hint = document.createElement("a");
  hint.className = "dev-menu-hint";
  hint.href = DEV_MENU_URL;
  hint.innerHTML = "Modo desarrollador <kbd>Mayús + D</kbd>";
  document.getElementById("menu-version").before(hint);

  window.addEventListener("keydown", event => {
    if (event.code !== "KeyD" || !event.shiftKey || event.repeat || event.altKey ||
        event.ctrlKey || event.metaKey || !menu.classList.contains("active") ||
        document.getElementById("reset-week").open) return;
    event.preventDefault();
    location.assign(DEV_MENU_URL);
  });
}

window.addEventListener("DOMContentLoaded", async () => {
  // También cubre los botones que se crean al recibir cada pedido.
  document.addEventListener("contextmenu", event => {
    if (event.target.closest("button, .btn, .scare-option") &&
        (event.pointerType === "touch" || window.matchMedia("(pointer: coarse)").matches)) {
      event.preventDefault();
    }
  });
  const preview = parseDevPreview();
  if (preview?.kind === "dev") {
    const { showDeveloperMenu } = await import("./devMenu.js");
    showDeveloperMenu();
    return;
  }
  if (preview?.kind === "ending" || preview?.kind === "postcredits") {
    const { showEnding } = await import("./ending.js");
    document.getElementById("screen-menu").classList.remove("active");
    showEnding({
      night: preview.night,
      preview: preview.kind === "postcredits" && !preview.full,
      onExit: () => location.replace(DEV_MENU_URL),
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
  if (!preview && isDevHost()) bindDeveloperShortcut();
  new Game(preview);
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("Service worker no registrado:", err);
    });
  });
}
