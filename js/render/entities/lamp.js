import * as THREE from "three";
import { glow } from "../texUtils.js";

export function buildLamp(r) {
  const shadeGeo = new THREE.CylinderGeometry(0.085, 0.39, 0.24, 18, 1, true);
  const shadeMat = r.mat(0x4f1c16, { side: THREE.DoubleSide, metalness: 0.38 });
  r.bulbMat = new THREE.MeshStandardMaterial({ color: 0xffd899, emissive: 0xffad49, emissiveIntensity: 3 });
  const bulbGeo = new THREE.SphereGeometry(0.085, 10, 8);
  r.lampGlows = [];
  for (const [x, z, y] of [[-2.7, 6.1, 2.51], [2.6, 6.8, 2.51], [0.4, 9.3, 2.34]]) {
    r.box(0.029, 3.3 - y, 0.029, r.mats.metalDark, x, (3.3 + y) / 2, z);
    const shade = new THREE.Mesh(shadeGeo, shadeMat);
    shade.position.set(x, y, z);
    const bulb = new THREE.Mesh(bulbGeo, r.bulbMat);
    bulb.position.set(x, y - 0.142, z);
    r.root.add(bulb, shade);
    r.lampGlows.push(glow(r.root, 0xff9c46, 0.5, x, y - 0.155, z - 0.125, 2.4, 2.1));
  }
}
