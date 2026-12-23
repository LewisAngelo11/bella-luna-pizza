import * as THREE from "three";
import { texCanvas, glow } from "../texUtils.js";
import { grain, noise } from "../weather.js";

export function buildWindow(r) {
  const night = texCanvas((ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#112637");
    sky.addColorStop(0.62, "#67afc6");
    sky.addColorStop(1, "#122439");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#d4f6ff";
    ctx.shadowColor = "#91deff";
    ctx.shadowBlur = 34;
    ctx.beginPath();
    ctx.arc(178, 98, 20, 0, 2 * Math.PI);
    ctx.fill();
    ctx.shadowBlur = 0;
    for (let layer = 0; layer < 2; layer++) {
      ctx.fillStyle = layer ? "#0b1821" : "#2c5267";
      for (let x = 0; x < w; x += 16) {
        const y = 143 + layer * 45 + noise(x * 0.007, layer) * 59;
        ctx.beginPath();
        ctx.moveTo(x, y - Math.random() * 40);
        ctx.lineTo(x - 31, h);
        ctx.lineTo(x + 31, h);
        ctx.fill();
      }
    }
    grain(ctx, w, h, 13);
    for (let i = 0; i < 290; i++) {
      ctx.fillStyle = 'rgba(180,221,255,' + Math.random() * 0.25 + ')';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1, Math.random() ** 5 * 70 + 2);
    }
  }, 512, 256);
  // La pared comienza en 13.075. Dejar cristal y lluvia por dentro del marco.
  const view = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.13),
    new THREE.MeshBasicMaterial({ map: night, toneMapped: false }));
  view.position.set(-2.6, 1.86, 12.97);
  r.root.add(view);
  for (const y of [0.8, 2.29, 2.92]) r.box(4.6, 0.09, 0.18, r.mats.woodDark, -2.6, y, 12.8);
  for (let i = 0; i <= 4; i++) r.box(0.08, 2.2, 0.18, r.mats.woodDark, -4.8 + 1.1 * i, 1.86, 12.8);
  glow(r.root, 0x66bfff, 0.19, -2.6, 1.8, 12.6, 7, 4);
}
