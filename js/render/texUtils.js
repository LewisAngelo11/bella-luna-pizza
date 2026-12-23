import * as THREE from "three";

export function texCanvas(draw, w = 256, h = 256) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export function bumpFromColor(colorTex, amount = 1) {
  const img = colorTex.image;
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.min(255, ((d[i] + d[i + 1] + d[i + 2]) / 3) * amount);
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(data, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.repeat.copy(colorTex.repeat);
  return t;
}

// Reutilizar el mismo degradado para luces difusas y partículas de borde suave.
let halo;
export function softDisc() {
  if (!halo) {
    halo = texCanvas((ctx) => {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "white");
      g.addColorStop(0.16, "rgba(255,255,255,0.58)");
      g.addColorStop(0.47, "rgba(255,255,255,0.18)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }, 128, 128);
    halo.wrapS = halo.wrapT = THREE.ClampToEdgeWrapping;
  }
  return halo;
}

export function glow(parent, color, opacity, x, y, z, width, height = width) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softDisc(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  sprite.position.set(x, y, z);
  sprite.scale.set(width, height, 1);
  parent.add(sprite);
  return sprite;
}

// Reproducible en el visor y en cualquier turno. No consume el azar del juego.
export function seeded(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// Una sola textura de un canal para el espectro, el local y las visitas.
let filmGrain;
export function grainMap() {
  if (filmGrain) return filmGrain;
  const random = seeded(87);
  const data = Uint8Array.from({length: 128*128}, () => random()*256);
  const map = new THREE.DataTexture(data, 128, 128, THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  filmGrain = map;
  return map;
}
