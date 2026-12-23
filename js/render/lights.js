import * as THREE from "three";

// Coordenadas finales de la sala (el comedor está en −Z).
export function setupLights(r) {
  const point = (hex, intensity, range, x, y, z) => {
    const light = new THREE.PointLight(hex, intensity, range);
    light.position.set(x, y, z);
    r.scene.add(light);
    return light;
  };
  r.hemi = new THREE.HemisphereLight(0xb1cef2, 0x704246, 0.86);
  r.scene.add(r.hemi);
  r.lamp = point(0xffa45b, 10, 9, 0.6, 2.38, -5.6);
  r.counterLight = point(0xffdda4, 4.2, 5.5, -0.32, 2.49, -0.88);
  r.windowLight = point(0x71cfff, 14, 10, -2.9, 2.3, -10.9);
  r.backLight = point(0x9ce3ef, 11, 10, 0.92, 2.42, 4.25);
  r.ovenLight = point(0xff5218, 4, 6, r.ovenGroup.position.x, 0.92, r.ovenGroup.position.z - 1.45);
}
