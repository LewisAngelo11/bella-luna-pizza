import * as THREE from "three";
import { createNoise2D } from "../../vendor/simplex-noise.js";
import { texCanvas } from "./texUtils.js";

// Un campo continuo por sesión. Los materiales lo muestrean al crearse.
export const noise = createNoise2D();

// Una textura pequeña compartida evita leer y reescribir los píxeles de cada lienzo.
let grainLayer;
export function grain(ctx, width, height, amount = 20) {
  if (!grainLayer) {
    grainLayer = document.createElement("canvas");
    grainLayer.width = grainLayer.height = 192;
    const source = grainLayer.getContext("2d");
    const image = source.createImageData(192, 192);
    for (let i = 0; i < 192 * 192; i++) {
      const x = i % 192, y = Math.floor(i / 192);
      const value = 128 + 84 * noise(x / 17, y / 17) + 128 * (Math.random() - 0.5);
      image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = value;
      image.data[i * 4 + 3] = 255;
    }
    source.putImageData(image, 0, 0);
  }
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = amount / 230;
  ctx.drawImage(grainLayer, 0, 0, width, height);
  ctx.restore();
}

// Una sola textura en movimiento para toda la cortina de lluvia.
export function rainSheet(parent, x, y, z, width, height, opacity) {
  const map = texCanvas((ctx, w, h) => {
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * w, y = Math.random() * h;
      const len = 3 + Math.random() * 15;
      ctx.strokeStyle = 'rgba(180,215,255,' + (0.12 + Math.random() * 0.55) + ')';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.24, y + len);
      ctx.stroke();
    }
  }, 512, 512);
  map.anisotropy = 1;
  map.repeat.set(width / height, 1);
  const rain = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, toneMapped: false }));
  rain.position.set(x, y, z);
  parent.add(rain);
  return map;
}
