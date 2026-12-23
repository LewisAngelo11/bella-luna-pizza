// La copia visual se retira mientras la hoja siguiente queda debajo.
let activePage;
export function turnPage(sheet, direction = 1) {
  if (!sheet) return;
  const dialog = sheet.closest("dialog");
  if (!dialog) sheet.dispatchEvent(new Event("paperflip", { bubbles: true }));
  activePage?.remove();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !sheet.animate) return;
  const bounds = sheet.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const overlay = document.createElement("div");
  overlay.className = "page-turn-overlay";
  overlay.inert = true;
  overlay.setAttribute("aria-hidden", "true");
  Object.assign(overlay.style, {
    left: bounds.left + "px", top: bounds.top + "px",
    width: bounds.width + "px", height: bounds.height + "px",
  });

  const copy = sheet.cloneNode(true);
  copy.removeAttribute("id");
  copy.querySelectorAll("[id]").forEach(node => node.removeAttribute("id"));
  const style = getComputedStyle(sheet);
  Object.assign(copy.style, {
    width: "100%", height: "100%", maxHeight: "none",
    margin: "0", padding: style.padding, transform: "none",
    overflow: "hidden", position: "relative",
  });
  copy.scrollTop = sheet.scrollTop;
  const leaf = document.createElement("div");
  leaf.className = "page-turn-leaf";
  leaf.style.transformOrigin = direction > 0 ? "left center" : "right center";
  leaf.append(copy);
  overlay.append(leaf);
  (dialog || document.body).append(overlay);
  activePage = overlay;
  copy.scrollTop = sheet.scrollTop;
  const animation = leaf.animate([
    { transform: "rotateY(0deg)", filter: "brightness(1)" },
    { transform: `rotateY(${direction * -36}deg)`, filter: "brightness(.86)", offset: .34 },
    { transform: `rotateY(${direction * -91}deg)`, filter: "brightness(.61)", opacity: 1, offset: .58 },
    { transform: `rotateY(${direction * -168}deg)`, filter: "brightness(.72)", opacity: 0 },
  ], { duration: 360, easing: "cubic-bezier(.33,.14,.34,1)" });
  animation.finished.then(() => overlay.remove(), () => overlay.remove());
}
