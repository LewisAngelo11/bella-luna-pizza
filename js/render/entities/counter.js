import * as THREE from "three";

export function buildCounter(r) {
  const { metal, metalDark, ceramic, wood, woodDark } = r.mats;
  r.box(8.2, 0.85, 0.85, woodDark, 0, 0.42, 1.15);
  r.box(8.4, 0.1, 1.1, wood, 0, 0.9, 1.1);
  r.box(8.4, 0.03, 1.11, metal, 0, 0.96, 1.1);

  for (let i = -3; i <= 3; i++) {
    r.box(0.95, 0.62, 0.05, wood, i * 1.1, 0.4, 0.7);
    r.box(0.88, 0.04, 0.06, metalDark, i * 1.1, 0.72, 0.68);
  }

  r.box(0.58, 0.4, 0.45, metalDark, -2.7, 1.16, 0.95);
  r.box(0.5, 0.08, 0.12, metal, -2.7, 1.38, 0.78);
  r.box(0.42, 0.14, 0.03, r.mat(0x33ff77, { emissive: 0x22aa44 }), -2.7, 1.32, 0.7);
  for (let i = 0; i < 4; i++) r.box(0.08, 0.04, 0.04, metal, -2.9 + i * 0.12, 1.05, 0.72);
  r.box(0.28, 0.1, 0.22, metalDark, -3.55, 1.01, 0.95);
  r.box(0.22, 0.08, 0.08, metalDark, -3.55, 1.12, 0.95);

  // Dejar libre el centro para leer la sombra en todas las plantillas.
  const disc = new THREE.CylinderGeometry(1, 1, 1, 20);
  function cylinder(mat, x, y, z, radius, height, parent = r.root) {
    const obj = new THREE.Mesh(disc, mat);
    obj.scale.set(radius, height, radius);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  cylinder(wood, -1.19, 0.993, 1.21, 0.354, 0.034);
  cylinder(r.mat(0xb9662f), -1.19, 1.03, 1.21, 0.316, 0.045);
  cylinder(r.mat(0xffba54), -1.19, 1.057, 1.21, 0.276, 0.012);
  const pepperoni = r.mat(0xa52a18);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4, rad = 0.065 * Math.sqrt(i);
    cylinder(pepperoni, -1.19 + rad * Math.sin(a), 1.065, 1.21 + rad * Math.cos(a), 0.038, 0.006);
  }
  for (const [x, material] of [[-0.64, ceramic], [-0.78, woodDark]]) {
    cylinder(material, x, 1.045, 1, 0.043, 0.14);
    cylinder(metal, x, 1.125, 1, 0.045, 0.025);
  }
  r.box(0.43, 0.03, 0.35, wood, 0.52, 0.99, 0.96);
  r.box(0.22, 0.016, 0.065, metal, 0.51, 1.014, 0.96);
  r.box(0.1, 0.028, 0.038, woodDark, 0.66, 1.02, 0.96);

  // La cara de la máquina apunta al jugador, incluido el piloto de recarga.
  const machine = new THREE.Group();
  machine.position.set(1.28, 0.975, 1.34);
  machine.rotation.y = -0.62;
  r.root.add(machine);
  const red = r.mat(0x952a23, { roughness: 0.36 });
  r.box(0.43, 0.48, 0.24, red, 0, 0.24, -0.065, machine);
  r.box(0.42, 0.28, 0.035, metal, 0, 0.185, 0.058, machine);
  r.box(0.44, 0.137, 0.42, red, 0, 0.429, 0, machine);
  r.box(0.44, 0.024, 0.42, metal, 0, 0.507, 0, machine);
  r.box(0.43, 0.041, 0.42, metalDark, 0, 0.021, 0, machine);
  cylinder(metalDark, 0, 0.312, 0.15, 0.052, 0.105, machine);
  cylinder(ceramic, 0, 0.107, 0.15, 0.072, 0.132, machine);
  cylinder(woodDark, 0, 0.174, 0.15, 0.063, 0.003, machine);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.011, 6, 12), ceramic);
  handle.position.set(0.076, 0.11, 0.15);
  machine.add(handle);
  r.coffeeReadyLight = r.box(0.037, 0.037, 0.012,
    r.mat(0xff4422, { emissive: 0xcc2200 }), -0.17, 0.43, 0.216, machine);
  r.makeLabel("CAFETERA", 0.034, 0.429, 0.215, 0.084, 0xffdda1, machine);
  // Un único volumen para seleccionar también la taza y la bandeja.
  const hit = r.box(0.445, 0.52, 0.45, metalDark, 0, 0.26, 0, machine);
  hit.visible = false;
  r.markInteractable(hit, "coffee");
}
