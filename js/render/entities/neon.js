import * as THREE from "three";
import { texCanvas, glow } from "../texUtils.js";

export function buildNeon(r) {
  const map = texCanvas((ctx, w, h) => {
    ctx.fillStyle = "#220d14";
    ctx.fillRect(0, 0, w, h);
    ctx.shadowColor = "#ff192d";
    ctx.shadowBlur = 20;
    ctx.strokeStyle = "#ff433f";
    ctx.lineWidth = 5;
    ctx.strokeRect(11, 11, w - 22, h - 22);
    ctx.font = "bold 77px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffb69f";
    ctx.fillText("ABIERTO", w / 2, 92);
  }, 448, 128);
  r.neon = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.56),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  r.neon.position.set(-2.6, 2.56, 12.51);
  r.root.add(r.neon);
  r.neonGlow = glow(r.root, 0xff1625, 0.5, -2.6, 2.56, 12.46, 3.9, 1.8);
}
