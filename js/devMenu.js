import { isDevHost } from "./devPreview.js";

export function showDeveloperMenu() {
  if (!isDevHost()) return;
  const app = document.getElementById("app");
  app.className = "developer-menu";
  app.innerHTML = `
    <main class="developer-content" aria-labelledby="developer-title">
      <header class="developer-header">
        <div>
          <p class="eyebrow">Bella Luna Pizza</p>
          <h1 id="developer-title">Modo desarrollador</h1>
        </div>
        <a class="btn small ghost" href="./">Volver al menú <kbd>Esc</kbd></a>
      </header>
      <section aria-labelledby="developer-shifts">
        <h2 id="developer-shifts">Simuladores</h2>
        <div class="developer-links">
          <a href="?preview=thursday"><strong>Noche 4 · Jueves</strong><span>Turno de 03:00 a 06:00</span></a>
          <a href="?preview=friday"><strong>Noche 5 · Viernes</strong><span>Turno de 02:00 a 06:00</span></a>
          <a href="?preview=velkhareth"><strong>Noche 6 · Sábado</strong><span>Turno de 03:00 a 06:00</span></a>
          <a href="?preview=shadows"><strong>Sombras de Velkhareth</strong><span>Cruces y variantes del mostrador</span></a>
        </div>
      </section>
      <section aria-labelledby="developer-previews">
        <h2 id="developer-previews">Visores</h2>
        <div class="developer-links">
          <a href="?preview=normal"><strong>Clientes y anomalías</strong><span>Aspecto, saludos y pedidos</span></a>
          <a href="?preview=pizza"><strong>Pizzas</strong><span>Recetas en el mostrador</span></a>
          <a href="?preview=jumpscare"><strong>Jumpscares</strong><span>Espectro humano y Velkhareth</span></a>
          <a href="?preview=ending&night=5"><strong>Carta final</strong><span>Final de la noche 5</span></a>
          <a href="?preview=postcredits"><strong>Epílogo</strong><span>Exterior al amanecer</span></a>
        </div>
      </section>
    </main>`;

  window.addEventListener("keydown", event => {
    if (event.key === "Escape") location.replace("./");
  });
}
