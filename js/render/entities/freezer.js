import * as THREE from "three";
import { glow, softDisc } from "../texUtils.js";

export function buildFreezer(r) {
  const g = r.freezerGroup = new THREE.Group();
  r.freezerRestX = -4.94;
  g.position.set(r.freezerRestX, 0, 3.85);
  g.rotation.y = Math.PI / 2;
  r.root.add(g);
  const { metal, metalDark } = r.mats;
  const cabinet = r.mat(0x83abba, { roughness: 0.44, metalness: 0.27 });
  const ice = r.mat(0x8fcedc, { emissive: 0x236786 });
  // Caja hueca para que al abrir sí se vean las bandejas.
  const back = r.box(1.24, 2.18, 0.1, ice, 0, 1.09, -0.42, g);
  for (const x of [-0.59, 0.59]) r.box(0.1, 2.18, 0.94, cabinet, x, 1.09, 0, g);
  for (const y of [0.115, 2.065]) r.box(1.25, 0.23, 0.94, cabinet, 0, y, 0, g);
  for (const y of [0.72, 1.34]) {
    r.box(1.09, 0.035, 0.78, metal, 0, y, 0.038, g);
    r.box(0.47, 0.19, 0.38, metalDark, 0.15, y + 0.114, 0, g);
    r.box(0.26, 0.22, 0.33, cabinet, -0.28, y + 0.13, 0.1, g);
  }
  for (let i = 0; i < 10; i++) r.box(0.058, 0.13, 0.02, metalDark, i * 0.103 - 0.46, 0.12, 0.48, g);
  const pivot = r.freezerDoorPivot = new THREE.Group();
  pivot.position.set(0.6, 1.09, 0.52);
  g.add(pivot);
  for (const y of [0.38,1.8]) r.box(.07,.18,.09,metalDark,.6,y,.52,g);
  r.freezerDoor = r.box(1.18, 1.8, 0.09, cabinet, -0.6, 0, 0, pivot);
  r.box(1.05, 1.66, 0.035, metal, -0.6, 0, 0.055, pivot);
  r.box(0.08, 0.7, 0.08, metalDark, -1.015, 0, 0.12, pivot);
  r.box(0.8, 0.23, 0.08, metalDark, -0.6, 0.59, 0.078, pivot);
  r.makeLabel("−18°C", -0.6, 0.59, 0.13, 0.16, 0x83dcee, pivot);
  r.makeLabel("CONGELADOR", 0, 2.065, 0.48, 0.16, 0xd6f5ff, g);
  r.box(0.97, 0.022, 0.03, ice, 0, 1.969, 0.49, g);
  r.markInteractable(r.freezerDoor, "freezer");
  r.markInteractable(back, "freezer");
  r.freezerGlow = glow(g, 0x4addff, 0, 0, 1, 0.52, 2.8, 3.2);

  const pos = new Float32Array(40 * 3);
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = (Math.random() - 0.5) * 0.94;
    pos[i + 1] = 0.4 + Math.random() * 1.4;
    pos[i + 2] = 0.3 + Math.random() * 0.5;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  r.freezerMist = new THREE.Points(mistGeo,
    new THREE.PointsMaterial({ map: softDisc(), color: 0xabebff, size: 0.42, transparent: true, opacity: 0, depthWrite: false }));
  g.add(r.freezerMist);
}
