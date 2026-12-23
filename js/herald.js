import { newspaper } from "./endingText.js";
import { turnPage } from "./pageTurn.js";

export function heraldMarkup() {
  const paragraphs = items => items.map(text => `<p>${text}</p>`).join("");
  return `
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
    <footer class="herald-tools">
      <nav aria-label="Páginas del periódico" hidden>
        <button aria-label="Página anterior">← <span>Anterior</span></button>
        <span aria-live="polite"></span>
        <button aria-label="Página siguiente"><span>Siguiente</span> →</button>
      </nav>
      <button class="herald-close" aria-label="Cerrar periódico"><kbd>Esc</kbd> Cerrar<span> periódico</span></button>
    </footer>`;
}

export function bindHerald(reader, signal, onTurn) {
  const sheet = reader.querySelector("article");
  const tools = reader.querySelector("footer");
  const nav = tools.querySelector("nav");
  const [previous, next] = nav.querySelectorAll("button");
  const photo = sheet.querySelector("figure");
  const blocks = [
    sheet.querySelector(".herald-lead"), sheet.querySelector(".herald-deck"),
    photo, ...sheet.querySelectorAll(".herald-columns p"), sheet.querySelector("blockquote"),
  ];
  let pages = [], current = 0;

  function show(page) {
    current = page;
    sheet.classList.toggle("continued", page > 0);
    for (const block of blocks) block.hidden = !pages[page].includes(block);
    nav.querySelector("[aria-live]").textContent = `${page + 1} / ${pages.length}`;
    previous.disabled = page === 0;
    next.disabled = page === pages.length - 1;
  }

  function fit() {
    if (!reader.open) return;
    const anchor = pages[current]?.[0];
    const items = blocks.filter(block => block !== photo || photo.querySelector("img").hasAttribute("src"));
    const gap = parseFloat(getComputedStyle(reader).rowGap);
    const available = reader.clientHeight - tools.offsetHeight - gap - 2;
    sheet.classList.remove("paged", "continued");
    for (const block of items) block.hidden = false;
    nav.hidden = true;

    // Conservar la portada a tres columnas mientras se pueda leer entera.
    if (reader.clientWidth >= 700) {
      for (let size = 20; size >= 14; size -= .5) {
        sheet.style.fontSize = size + "px";
        if (sheet.offsetHeight <= available) {
          pages = [items];
          current = 0;
          return;
        }
      }
    }

    sheet.classList.add("paged");
    sheet.style.removeProperty("font-size");
    for (const block of items) block.hidden = true;
    pages = [[]];
    for (const block of items) {
      block.hidden = false;
      const page = pages[pages.length - 1];
      if (sheet.offsetHeight > available && page.length) {
        for (const item of page) item.hidden = true;
        sheet.classList.add("continued");
        pages.push([]);
      }
      pages[pages.length - 1].push(block);
    }
    nav.hidden = pages.length === 1;
    show(Math.max(0, pages.findIndex(page => page.includes(anchor))));
  }

  function move(direction) {
    const page = current + direction;
    if (page < 0 || page >= pages.length) return;
    onTurn?.();
    turnPage(sheet, direction);
    show(page);
  }

  previous.onclick = () => move(-1);
  next.onclick = () => move(1);
  reader.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft") move(-1);
    if (event.key === "ArrowRight") move(1);
  }, { signal });
  const observer = new ResizeObserver(fit);
  observer.observe(reader);
  signal.addEventListener("abort", () => observer.disconnect(), { once:true });
  return fit;
}
