import { newspaper } from "./endingText.js";

export function heraldMarkup() {
  const paragraphs = items => items.map(text => `<p>${text}</p>`).join("");
  return `
    <div class="herald-scroll" tabindex="0" aria-labelledby="herald-title">
      <article class="herald-paper">
        <header class="herald-header">
          <p class="herald-name">El Heraldo Local</p>
          <div class="herald-lead">
            <p class="herald-date">Edición dominical · 19 de octubre de 1997</p>
            <h2 id="herald-title" tabindex="-1">${newspaper.headline}</h2>
          </div>
          <p class="herald-deck">${newspaper.deck}</p>
        </header>
        <div class="herald-columns">
          <div>${paragraphs(newspaper.paragraphs.slice(0, 3))}</div>
          <div class="herald-center">
            <figure>
              <img width="720" height="420" alt="Fotografía monocromática de la fachada de Bella Luna Pizza">
              <figcaption>Fachada del establecimiento, sábado por la mañana.</figcaption>
            </figure>
            ${paragraphs(newspaper.paragraphs.slice(3, 4))}
          </div>
          <div>${paragraphs(newspaper.paragraphs.slice(4))}</div>
        </div>
        <blockquote>${newspaper.quote}</blockquote>
      </article>
    </div>
    <footer class="herald-tools">
      <button type="button" class="herald-close" aria-label="Cerrar periódico"><kbd>Esc</kbd> Cerrar periódico</button>
    </footer>`;
}
