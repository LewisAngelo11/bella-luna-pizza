import * as THREE from "three";
import { texCanvas } from "../texUtils.js";

export function buildMenu(r) {
  const map = texCanvas((ctx, w, h) => {
    ctx.fillStyle = "#192623";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#ab8561";
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.textAlign = "center";
    ctx.font = "italic bold 60px Georgia, serif";
    ctx.fillStyle = "#ffc071";
    ctx.fillText("Bella Luna", 256, 83);
    ctx.font = "29px monospace";
    ctx.fillStyle = "#f5e2bf";
    ["Margarita", "Pepperoni", "Diavola", "Funghi", "Pan de ajo"].forEach((name, i) => {
      ctx.fillText(name.padEnd(15, "·") + [95, 110, 130, 115, 45][i], 256, 148 + i * 46);
    });
  }, 512, 384);
  r.box(2.85, 2.21, 0.15, r.mats.wood, 1.78, 1.8, 12.97);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.06),
    new THREE.MeshBasicMaterial({ map, color: 0xdca782, toneMapped: false }));
  board.position.set(1.78, 1.8, 12.88);
  r.root.add(board);
}
