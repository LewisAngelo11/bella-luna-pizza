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

// Bancos de niebla a distinta profundidad. Solo se genera la textura al
// desbloquear el sábado y el movimiento se limita a desplazar sus UV.
let mistTexture;
function mistMap() {
  mistTexture ??= texCanvas((ctx,w,h) => {
    const pixels = ctx.createImageData(w,h);
    for (let y=0; y<h; y++) {
      const v = y/h;
      for (let x=0; x<w; x++) {
        const u = x/w;
        const cloud = .52 + .32*noise(5*u,4*v) + .16*noise(13*u,9*v) + .07*noise(31*u,19*v);
        const veil = THREE.MathUtils.smoothstep(v + cloud*.28,.22,.98);
        const i = 4*(y*w+x);
        pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = 255;
        pixels.data[i+3] = 255*cloud*veil*(1-THREE.MathUtils.smoothstep(v,.72,1));
      }
    }
    ctx.putImageData(pixels,0,0);
  },256,128);
  const map = mistTexture.clone();
  map.wrapS = THREE.MirroredRepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 1;
  return map;
}

export function updateSaturdayMist(view, enabled, exterior = false) {
  if (!enabled) {
    if (view.mistBanks) view.mistBanks.visible = false;
    return;
  }
  if (!view.mistBanks) {
    const group = view.mistBanks = new THREE.Group();
    view.scene.add(group);
    const plane = new THREE.PlaneGeometry();
    let layers;
    if (view.dawn) {
      // El amanecer se ve desde el estacionamiento, más de frente que el menú.
      layers = [[-1.6,6,30,4.8,-.34,.42], [0,1,38,6,-.34,.52]];
    } else if (exterior) {
      layers = [[-1,6,30,4.8,-.72,.42], [5,1,38,6,-.72,.52]];
    } else {
      layers = [[0,-3.6,15,2.55,0,.39], [0,-8,18,3.5,0,.54], [0,2.5,14,2.35,Math.PI,.32]];
    }
    for (const [x,z,width,height,yaw,opacity] of layers) {
      const material = new THREE.MeshBasicMaterial({
        map: mistMap(), color: 0xa6c3cf, transparent:true, opacity,
        depthWrite:false, fog:false, toneMapped:false,
      });
      const bank = new THREE.Mesh(plane,material);
      bank.userData.width = width;
      bank.position.set(x,height/2-.18,z);
      bank.scale.set(width,height,1);
      bank.rotation.y = yaw;
      group.add(bank);
    }
  }
  view.mistBanks.visible = true;
  view.mistBanks.children.forEach((bank,i) => {
    const map = bank.material.map;
    if (view.dawn) {
      // Margen para el movimiento lateral y el cambio de encuadre al leer.
      const repeat = Math.max(1, view.camera.aspect / 2);
      bank.scale.x = bank.userData.width * repeat;
      map.repeat.x = repeat;
    }
    map.offset.x = (1-map.repeat.x)/2 + .37*i + view.t*(i === 1 ? -.009 : .014);
  });
}
