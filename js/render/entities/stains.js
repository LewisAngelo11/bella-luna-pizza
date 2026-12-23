import * as THREE from "three";
import { texCanvas } from "../texUtils.js";

/** Iluminación y sombras de contacto del local. Nunca incluye a los clientes. */
export function buildStains(r) {
  const map = texCanvas((ctx, w, h) => {
    ctx.fillStyle = "#241e2b";
    ctx.fillRect(0, 0, w, h);
    function shade(x, z, rx, rz, alpha, color = "#070510") {
      ctx.save();
      ctx.translate((x + 6) * w / 12, (13.5 - z) * h / 21);
      ctx.scale(rx * w / 12, rz * h / 21);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, color);
      g.addColorStop(0.52, color + "99");
      g.addColorStop(1, color + "00");
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    ctx.globalCompositeOperation = "lighter";
    // Reflejos largos de los cristales y luz cálida bajo cada lámpara.
    shade(-2, 8.8, 3.2, 7.8, .75, "#1263ac");
    for (let i = 0; i < 4; i++) {
      shade(-3.8+i*.95, 8.2, .54, 6.12, .38, "#2c8ebc");
    }
    shade(0, -4, 2.15, 4.1, .7, "#579eac");
    shade(0, -5.7, .45, 2.8, .8, "#b51d0c");
    for (const { group } of Object.values(r.tables)) {
      const { x, z } = group.position;
      shade(x, z, 2.11, 2.95, .51, "#af5725");
      shade(x*.72, z*.57, .45, 2.6, .43, "#eb7f38");
    }
    ctx.globalCompositeOperation = "source-over";
    for (const { group } of Object.values(r.tables)) {
      const { x, z } = group.position;
      shade(x, z, 1.32, 1.34, 0.75);
      shade(x, z - 0.97, 0.57, 0.62, 0.72);
    }
    shade(r.freezerGroup.position.x, r.freezerGroup.position.z, 1.16, 1.35, 0.93);
    shade(r.ovenGroup.position.x, r.ovenGroup.position.z, 1.95, 1.58, 0.95);
    shade(3.2, -5.28, 2.47, 1.1, 0.83);
    for (const [x, z] of [[-3.2, 7.5], [2.5, 10.2], [1.2, 4.0]]) shade(x, z, 0.46, 0.34, 0.37);
  }, 256, 512);
  map.colorSpace = THREE.NoColorSpace;
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  r.mats.floor.uniforms.illumination.value = map;
}
