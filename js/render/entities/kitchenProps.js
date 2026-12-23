import * as THREE from "three";
import { glow } from "../texUtils.js";

export function buildKitchenProps(r) {
  const { metal, metalDark, wood } = r.mats;
  // Despensa. Las latas y las cajas se instancian junto con las del comedor.
  const carton = r.mat(0xcaa071);
  const can = new THREE.CylinderGeometry(0.108, 0.108, 0.27, 10);
  for (const x of [2, 4.34]) {
    for (const z of [-4.98, -5.59]) r.box(0.078, 2.46, 0.078, metalDark, x, 1.23, z);
  }
  for (let i = 0; i < 5; i++) {
    const y = i * 0.54 + 0.23;
    r.box(2.46, 0.07, 0.72, metal, 3.17, y, -5.28);
    if (i % 2 === 0) {
      for (let j = 0; j < 3; j++) {
        r.box(0.59, 0.36, 0.54, carton, j * 0.73 + 2.44, y + 0.215, -5.29);
        r.box(0.09, 0.362, 0.55, wood, j * 0.73 + 2.44, y + 0.215, -5.29);
      }
    } else {
      for (let j = 0; j < 8; j++) {
        const jar = new THREE.Mesh(can, j % 3 ? r.mat(0xb33421) : r.mats.ceramic);
        jar.position.set(2.23 + 0.25 * j, y + 0.17, -5.18);
        r.root.add(jar);
      }
    }
  }
  r.box(0.52, 0.45, 0.55, carton, 2.7, 0.225, -4.29);
  r.box(0.5, 0.37, 0.4, wood, 3.23, 0.185, -4.14);
  r.box(1.62, 0.11, 0.25, metalDark, 0, 3.1, -4.63);
  r.box(1.47, 0.052, 0.19, r.mat(0xdcfffa, { emissive: 0xb4eaf0 }), 0, 3.02, -4.63);
  glow(r.root, 0x91eaff, 0.4, 0, 2.97, -4.52, 3.6, 0.86);
}
