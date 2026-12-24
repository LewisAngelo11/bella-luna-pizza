import { Renderer } from "./render/Renderer.js";
import { pizzaRecipes, pineappleRecipes } from "./rules.js";
import { DEV_MENU_URL } from "./devPreview.js";

export function showPizzaPreview() {
  const app = document.getElementById("app");
  app.innerHTML = `
    <canvas id="game" aria-label="Pizza en el mostrador"></canvas>
    <nav class="pizza-preview">
      <button class="btn small" aria-label="Anterior">←</button>
      <select class="preview-event" aria-label="Pedido"></select>
      <button class="btn small" aria-label="Siguiente">→</button>
      <a class="btn small" href="${DEV_MENU_URL}">Desarrollo</a>
    </nav>`;
  const select = app.querySelector("select");
  const recipes = new Map([...pizzaRecipes, ...pineappleRecipes].map(([order, recipe]) => [recipe, order]));
  for (const [recipe, order] of recipes) select.add(new Option(order, recipe));
  select.value = "calzone";
  const room = new Renderer(app.querySelector("canvas"));
  const state = { hourDecimal: 23, doorLocked: true, freezerOpen: false, ovenOn: true };
  room.update(1 / 60, state);
  function draw() {
    room.setPizzaReady(true, select.value);
    const camera = room.camera;
    camera.clearViewOffset();
    camera.aspect = innerWidth / innerHeight;
    camera.fov = Math.max(32, 2 * Math.atan(.42 / camera.aspect) * 180 / Math.PI);
    const target = room.pizzaBoard.getWorldPosition(camera.position.clone());
    target.y += .07;
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    room.draw(state);
  }
  function step(delta) {
    select.selectedIndex = (select.selectedIndex + delta + select.length) % select.length;
    draw();
  }
  const [previous, next] = app.querySelectorAll("button");
  previous.onclick = () => step(-1);
  next.onclick = () => step(1);
  select.onchange = draw;
  window.addEventListener("resize", draw);
  window.addEventListener("keydown", event => {
    if (event.key === "Escape") location.replace(DEV_MENU_URL);
    if (event.target === select) return;
    if (event.key === "ArrowLeft") step(-1);
    if (event.key === "ArrowRight") step(1);
  });
  draw();
}
