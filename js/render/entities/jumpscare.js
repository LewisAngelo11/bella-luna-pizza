import * as THREE from "three";
import { buildSpecter } from "./specter.js";

import { FIRST_CRY, RECOIL, SECOND_CRY } from "../../jumpscareTiming.js";
export { JUMPSCARE_DURATION } from "../../jumpscareTiming.js";

export function restJumpscare(r) {
  r.jumpVoid.visible = false;
  r.jumpGroup.position.set(0, 0.08, -2.85);
  r.jumpGroup.rotation.set(-0.035, 0.055, 0.093);
  r.specter.opening.value = 0.035;
  r.specter.gleam.value = 1;
  r.specter.drift.value = 0;
}

// Misma secuencia en la partida y en el visor. Primero inclina la cabeza,
// se precipita hacia el jugador y, después de un breve retroceso, vuelve a atacar.
export function poseJumpscare(r, elapsed) {
  r.jumpGroup.visible = true;
  r.jumpVoid.visible = true;
  const { smoothstep } = THREE.MathUtils;
  const rush = smoothstep(elapsed, 0.035, 0.28);
  const recoil = smoothstep(elapsed, 0.28, RECOIL) - smoothstep(elapsed, RECOIL, SECOND_CRY);
  const strike = smoothstep(elapsed, 0.54, 0.68);
  const tremor = Math.sin(elapsed*77) * Math.sin(elapsed*29) * rush;
  // Limitar el acercamiento en vertical para mantener visibles ambos ojos.
  const framing = Math.min(1, r.camera.aspect * 1.55 / r.camera.zoom);
  const depth = 2.52 - rush*0.985 + recoil*0.26 - strike*0.11;
  r.jumpGroup.position.set(
    Math.sin(elapsed*24)*0.018 + tremor*0.024,
    0.08 + rush*0.076 + tremor*0.029,
    -depth / framing,
  );
  r.jumpGroup.rotation.set(
    0.025 + tremor*0.02,
    0.066*Math.cos(elapsed*13) + tremor*0.034,
    0.21 - rush*0.32 + strike*0.17 + tremor*0.043,
  );
  r.specter.opening.value = -0.21 + 0.75*smoothstep(elapsed, 0.09, FIRST_CRY) - recoil*0.25 + tremor*0.065;
  r.specter.gleam.value = 0.92 + rush*0.51 + tremor*0.22;
  r.specter.drift.value = elapsed;
}

export function setupJumpscare(r) {
  r.jumpGroup = new THREE.Group();
  r.jumpGroup.visible = false;
  r.specter = buildSpecter(r.jumpGroup);

  // El espectro y su fondo siempre siguen a la cámara.
  r.jumpVoid = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, toneMapped: false }),
  );
  r.jumpVoid.position.z = -8;
  r.jumpVoid.renderOrder = -1;
  r.camera.add(r.jumpVoid, r.jumpGroup);
  restJumpscare(r);
}
