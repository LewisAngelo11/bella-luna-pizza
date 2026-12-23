import * as THREE from "three";
import { glow, texCanvas } from "../texUtils.js";
import { grain, noise } from "../weather.js";

// El ruido se prepara una vez. Dos lecturas de textura por píxel de la boca
// del horno forman las llamas sin recalcular un canvas en cada cuadro.
function fire() {
  const texture = texCanvas((ctx, w, h) => {
    const pixels = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const x = i % w, y = Math.floor(i / w);
      const a = y * 2 * Math.PI / h;
      pixels.data[i * 4] = 127 + 126 * noise(x / 28 + Math.sin(a), 2 * Math.cos(a));
      pixels.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
  }, 128, 128);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.MirroredRepeatWrapping;
  texture.anisotropy = 1;
  return new THREE.ShaderMaterial({
    uniforms: { field: { value: texture }, time: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D field;
      uniform float time;
      void main() {
        vec2 p = vUv * vec2(1.6, 0.62);
        float n = texture2D(field, p - vec2(0.0, time * 0.54)).r;
        float detail = texture2D(field, 2.4 * p - vec2(n * 0.2, time)).r;
        float d = abs(vUv.x - 0.5) * 2.0;
        float heat = 0.46 + n * 0.42 + detail * 0.21 - vUv.y - d * d * 0.35;
        vec3 c = mix(vec3(0.016, 0.003, 0.002), vec3(0.84, 0.043, 0.002), smoothstep(-0.21, 0.11, heat));
        c = mix(c, vec3(1., 0.34, 0.009), smoothstep(0.06, 0.27, heat));
        c = mix(c, vec3(1., 0.94, 0.4), smoothstep(0.27, 0.57, heat));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

export function buildOven(r) {
  const g = r.ovenGroup = new THREE.Group();
  g.position.set(-3.05, 0, -5.45);
  // El renderizador invierte Z al montar la sala.
  r.mats.floor.uniforms.ovenOrigin.value.set(g.position.x, -g.position.z);
  r.root.add(g);

  const { metal, metalDark, oven } = r.mats;
  // Cámara hueca: la solera y las paredes dejan espacio delante de las llamas.
  const base = r.box(2.1, .38, 1.28, oven, 0, .19, .25, g);
  for (const side of [-1,1]) {
    const jamb = r.box(.4, 1.17, 1.28, oven, side*.85, .965, .25, g);
    r.markInteractable(jamb, "oven");
  }
  r.box(1.3,.14,1.28,oven,0,1.48,.25,g);
  // Un frente continuo une los ladrillos del arco con la cámara interior.
  // Solo el hueco del túnel deja ver el fuego, incluso desde los lados.
  const front = new THREE.Shape();
  front.moveTo(-1.05, 0);
  front.lineTo(-1.05, 1.55);
  front.lineTo(1.05, 1.55);
  front.lineTo(1.05, 0);
  front.closePath();
  const tunnel = new THREE.Path();
  tunnel.moveTo(-.595, .38);
  tunnel.lineTo(.595, .38);
  tunnel.lineTo(.595, .85);
  tunnel.absellipse(0, .85, .595, .465, 0, Math.PI);
  tunnel.closePath();
  front.holes.push(tunnel);
  const facade = new THREE.Mesh(new THREE.ExtrudeGeometry(front, {
    depth: .06, bevelEnabled: false, curveSegments: 16,
  }), oven);
  facade.position.z = -.45;
  g.add(facade);
  r.markInteractable(facade, "oven");
  const hood = r.box(2.24, 0.14, 1.45, metalDark, 0, 1.61, 0.2, g);
  const chimney = r.box(1.7, 0.4, 1.12, metal, 0, 1.86, 0.16, g);
  const vent = r.box(0.52, 1.25, 0.55, metalDark, 0, 2.67, 0.16, g);
  for (const y of [2.19, 3.01]) r.box(0.56, 0.06, 0.59, metal, 0, y, 0.16, g);
  const cavity = r.box(1.3, 1.14, .64, r.mat(0x160c0a), 0, .895, .57, g);
  const stoneMap = texCanvas((ctx,w,h) => {
    ctx.fillStyle = "#512f24";
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle = "#ac7450";
    ctx.fillRect(3,3,w-6,h-6);
    const soot = ctx.createLinearGradient(0,0,w,0);
    soot.addColorStop(0,"#1d1513de");
    soot.addColorStop(.5,"#43211633");
    soot.addColorStop(1,"#371d158f");
    ctx.fillStyle = soot;
    ctx.fillRect(0,0,w,h);
    grain(ctx,w,h,52);
  },64,64);
  const arch = r.mat(0xffffff, { map: stoneMap });
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    const stone = r.box(0.205, 0.156, 0.25, arch, Math.cos(a) * 0.7,
      0.85 + Math.sin(a) * 0.57, -0.55, g);
    stone.rotation.z = a;
  }
  for (const x of [-0.7, 0.7]) {
    for (let i = 0; i < 3; i++) r.box(0.205, 0.176, 0.25, arch, x, 0.403 + 0.181 * i, -0.55, g);
  }

  const mouth = r.ovenMouth = new THREE.Mesh(new THREE.PlaneGeometry(1.29, 1.06), fire());
  mouth.position.set(0, .885, .24);
  mouth.rotation.y = Math.PI;
  g.add(mouth);
  r.ovenGlow = glow(g, 0xff5015, 0.5, 0, 0.87, -0.74, 3.65, 3.1);

  const ledge = r.box(1.76, 0.09, 0.48, metalDark, 0, 0.34, -0.68, g);
  r.box(1.26,.055,1.1,r.mat(0x44251b),0,.413,-.32,g);
  const map = r.counterPizza.material.map;
  const pizza = r.ovenPizza = new THREE.Mesh(r.counterPizza.geometry,
    new THREE.MeshStandardMaterial({ map, emissiveMap:map, emissive:0xff9b42, roughness:.7 }));
  pizza.position.set(-.11,.442,-.34);
  pizza.scale.setScalar(1.37);
  pizza.visible = false;
  g.add(pizza);
  const label = r.makeLabel("HORNO", 0, 1.86, -0.425, 0.22, 0xffe29e, g);
  label.rotation.y = Math.PI;
  for (const part of [base, hood, chimney, vent, cavity, ledge]) r.markInteractable(part, "oven");
}
