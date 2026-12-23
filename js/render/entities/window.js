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
  const view = new THREE.Mesh(new THREE.PlaneGeometry(3.72, 2.13),
    new THREE.MeshBasicMaterial({ map: night, toneMapped: false }));
  view.position.set(-3, 1.86, 12.97);
  r.root.add(view);
  const bolt = texCanvas((ctx) => {
    ctx.translate(38, 0);
    ctx.strokeStyle = "#eefaff";
    ctx.shadowColor = "#82caff";
    ctx.shadowBlur = 10;
    for (const path of ["M300 0 L287 36 292 33 270 74 278 70 255 113 263 111 241 166",
                        "M275 68 L302 82 311 104 334 119", "M257 110 L238 120 226 144"]) {
      ctx.lineWidth = path.startsWith("M300") ? 2.6 : 1;
      ctx.stroke(new Path2D(path));
    }
  }, 512, 256);
  const lightning = r.lightning = new THREE.Mesh(view.geometry,
    new THREE.MeshBasicMaterial({ map: bolt, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false }));
  lightning.position.copy(view.position);
  lightning.position.z -= .01;
  lightning.visible = false;
  r.root.add(lightning);
  r.skyMaterial = view.material;
  const right = view.clone();
  right.position.x = 3;
  right.material = view.material.clone();
  const forest = night.clone();
  forest.repeat.set(.57, .95);
  forest.offset.set(.43, .03);
  forest.needsUpdate = true;
  right.material.map = forest;
  right.material.color = view.material.color;
  r.root.add(right);
  const frame = r.mats.woodDark;
  for (const x of [-3, 3]) {
    for (const y of [.8, 2.29, 2.92]) r.box(3.82,.09,.18,frame,x,y,12.8);
    for (let i=-2; i<=2; i++) r.box(.075,2.2,.18,frame,x+i*.93,1.86,12.8);
    glow(r.root,0x66bfff,.16,x,1.8,12.6,5,4);
  }

  // La puerta abre hacia el comedor. El fondo queda detrás de los visitantes.
  const street = new THREE.Mesh(new THREE.PlaneGeometry(11,6), right.material);
  street.position.set(0,2,20);
  r.root.add(street);
  r.box(5,.06,7.1,r.mats.metalDark,0,-.025,16.45);
  for (const x of [-.91,.91]) r.box(.13,2.92,.22,frame,x,1.46,12.94);
  r.box(1.94,.14,.22,frame,0,2.85,12.94);
  const door = r.entryDoor = new THREE.Group();
  door.position.set(-.85,0,12.97);
  r.root.add(door);
  const wood = r.mats.wood;
  for (const x of [.055,1.645]) r.box(.11,2.78,.1,wood,x,1.39,0,door);
  for (const y of [.86,2.22,2.72]) r.box(1.54,.12,.1,wood,.85,y,0,door);
  r.box(1.54,.82,.1,wood,.85,.41,0,door);
  r.box(1.3,.55,.04,frame,.85,.4,.055,door);
  r.box(1.5,1.87,.02,new THREE.MeshBasicMaterial({
    color:0x629bb5, transparent:true, opacity:.32, depthWrite:false,
  }),.85,1.79,0,door);
  r.box(.06,.47,.09,r.mats.metal,1.48,1.18,.1,door);
  r.box(.87,.28,.04,frame,.85,1.93,.04,door);
  r.makeLabel("ENTRADA",.85,1.93,.07,.19,0xffe8bc,door);
}
