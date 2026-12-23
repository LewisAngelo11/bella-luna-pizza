import { turnPage } from "./pageTurn.js";
// Reparte bloques completos en páginas, midiendo el espacio real de lectura.
export function fitDocuments() {
  const query = matchMedia("(max-width: 720px), (max-height: 560px), (pointer: coarse)");
  const states = [...document.querySelectorAll("#screen-letter > .letter, #screen-intro > .paper, #screen-rules > .paper")].map(sheet => {
    const body = sheet.querySelector(".letter-body, .intro-body, #rules-list");
    // Cada instrucción se puede pasar de página sin dividir su texto.
    for (const list of body.querySelectorAll(".intro-list")) {
      const wrappers = [...list.children].map(li => {
        const wrapper = list.cloneNode(false);
        wrapper.append(li);
        return wrapper;
      });
      list.replaceWith(...wrappers);
    }
    const nav = document.createElement("nav");
    nav.className = "document-pager";
    nav.setAttribute("aria-label", "Páginas del documento");
    nav.innerHTML = '<button type="button" aria-label="Página anterior">← Anterior</button><span aria-live="polite"></span><button type="button" aria-label="Página siguiente">Siguiente →</button>';
    body.after(nav);
    const state = { sheet, body, nav, page: 0, pages: [], anchor: null };
    const buttons = nav.querySelectorAll("button");
    buttons.forEach((button, index) => {
      button.onclick = () => {
        const direction = index === 0 ? -1 : 1;
        const next = state.page + direction;
        if (next < 0 || next >= state.pages.length) return;
        turnPage(sheet, direction);
        state.page = next;
        show(state);
      };
    });
    return state;
  });
  function show(state) {
    const { body, nav, pages } = state;
    state.page = Math.max(0, Math.min(state.page, pages.length - 1));
    const visible = pages[state.page] || [];
    state.anchor = visible[0];
    for (const node of body.children) node.toggleAttribute("data-document-hidden", !visible.includes(node));
    nav.querySelector("span").textContent = `Página ${state.page + 1} de ${pages.length}`;
    const buttons = nav.querySelectorAll("button");
    buttons[0].disabled = state.page === 0;
    buttons[1].disabled = state.page === pages.length - 1;
  }
  let pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      changes.disconnect();
      for (const state of states) {
        const { sheet, body } = state;
        if (!query.matches) {
          for (const node of body.children) node.removeAttribute("data-document-hidden");
          continue;
        }
        if (!sheet.offsetHeight) continue;
        const style = getComputedStyle(sheet.parentElement);
        const height = Math.min(innerHeight, visualViewport?.height ?? innerHeight);
        const available = height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - 20;
        const nodes = [...body.children];
        nodes.forEach((node, i) => {
          node.setAttribute("data-document-hidden", "");
          if (node.tagName === "LI") node.value = i + 1;
        });
        state.pages = [];
        let page = [];
        for (const node of nodes) {
          node.removeAttribute("data-document-hidden");
          if (sheet.offsetHeight > available && page.length) {
            state.pages.push(page);
            page.forEach(item => item.setAttribute("data-document-hidden", ""));
            page = [];
          }
          page.push(node);
        }
        if (page.length) state.pages.push(page);
        const anchorPage = state.pages.findIndex(items => items.includes(state.anchor));
        state.page = anchorPage < 0 ? 0 : anchorPage;
        show(state);
      }
      observe();
    });
  }
  const changes = new MutationObserver(schedule);
  function observe() {
    for (const { sheet } of states) changes.observe(sheet.parentElement, {
      attributes: true, attributeFilter: ["class"], childList: true, subtree: true,
    });
  }
  observe();
  window.addEventListener("resize", schedule);
  window.visualViewport?.addEventListener("resize", schedule);
  document.fonts.ready.then(schedule);
  schedule();
}
