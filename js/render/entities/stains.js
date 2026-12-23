import * as THREE from "three";
import { texCanvas } from "../texUtils.js";

/** Manchas y sombras de contacto fijas sobre el suelo, en una sola pasada. */
export function buildStains(r) {
  const map = texCanvas((ctx, w, h) => {
    function shade(x, z, rx, rz, alpha) {
      ctx.save();
      ctx.translate((x + 6) * w / 12, (13.5 - z) * h / 21);
      ctx.scale(rx * w / 12, rz * h / 21);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, "#070510");
      g.addColorStop(0.52, "#070510d9");
      g.addColorStop(1, "#07051000");
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    for (const { group } of Object.values(r.tables)) {
      const { x, z } = group.position;
      shade(x, z, 1.32, 1.34, 0.75);
      shade(x, z - 0.97, 0.57, 0.62, 0.72);
    }
    shade(-4.3, 5.4, 1.35, 1.16, 0.93);
    shade(-2.05, -4.1, 1.95, 1.58, 0.95);
    shade(3.2, -5.28, 2.47, 1.1, 0.83);
    for (const [x, z] of [[-3.2, 7.5], [2.5, 10.2], [1.2, 4.0]]) shade(x, z, 0.46, 0.34, 0.37);
  }, 256, 512);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(12, 21),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.004, 3);
  r.root.add(shadow);
}
