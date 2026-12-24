import * as THREE from "three";
import { buildHands, poseHands } from "./specterHands.js";
import { buildVelkhareth, poseVelkhareth } from "./velkhareth.js";
import { buildSpecter } from "./specter.js";

import { JUMPSCARE_IMPACT, JUMPSCARE_DURATION, RECOIL, SECOND_CRY, BITE_CONTACT,
  VELKHARETH_IMPACT, VELKHARETH_ROAR } from "../../jumpscareTiming.js";
export { JUMPSCARE_DURATION } from "../../jumpscareTiming.js";

export function clearImpactShake(r) {
  if (!r.jumpImpactActive) return;
  r.camera.updateProjectionMatrix();
  r.jumpImpactActive = false;
}

export function selectJumpscare(r, trueForm) {
  r.trueForm = trueForm;
  if (trueForm) r.velkhareth ??= buildVelkhareth(r.camera);
  if (r.velkhareth) r.velkhareth.root.visible = trueForm;
  r.jumpGroup.visible = r.jumpHands.visible = !trueForm;
}

export function restJumpscare(r) {
  clearImpactShake(r);
  r.jumpVoid.visible = false;
  if (r.trueForm) return poseVelkhareth(r, 0, true);
  r.specter.bite.value = 0;
  r.specter.gape.value = 0;
  r.jumpHands.visible = r.jumpGroup.visible;
  poseHands(r, .12, .42, 0);
  r.jumpGroup.position.set(0, 0.08, -2.85);
  r.jumpGroup.rotation.set(-0.035, 0.055, 0.093);
  r.specter.opening.value = 0.035;
  r.specter.gleam.value = 1;
  r.specter.drift.value = 0;
}

// La partida y el visor comparten los impactos y las poses.
export function poseJumpscare(r, elapsed) {
  r.jumpVoid.visible = true;
  const { smoothstep } = THREE.MathUtils;
  const secondRoar = r.trueForm && elapsed >= VELKHARETH_ROAR;
  const impact = r.trueForm ? (secondRoar ? VELKHARETH_ROAR : VELKHARETH_IMPACT) : JUMPSCARE_IMPACT;
  const impactTime = elapsed - impact;
  if (impactTime >= 0 && impactTime < .22 && !r.jumpMotionPreference?.matches) {
    const strength = (r.trueForm && !secondRoar ? 2.6 : 1) * smoothstep(impactTime, 0, .015) * (1 - smoothstep(impactTime, .025, .22));
    // Desplazar la proyección mueve también al espectro, que cuelga de la cámara.
    r.camera.updateProjectionMatrix();
    const projection = r.camera.projectionMatrix;
    projection.elements[8] += Math.sin(impactTime * 63) * strength * .013 / r.camera.aspect;
    projection.elements[9] += Math.sin(impactTime * 86) * strength * .011;
    r.camera.projectionMatrixInverse.copy(projection).invert();
    r.jumpImpactActive = true;
  } else {
    clearImpactShake(r);
  }
  if (r.trueForm) return poseVelkhareth(r, elapsed);
  const rush = smoothstep(elapsed, 0.035, 0.28);
  const recoil = smoothstep(elapsed, 0.28, RECOIL) - smoothstep(elapsed, RECOIL, SECOND_CRY);
  const strike = smoothstep(elapsed, RECOIL, SECOND_CRY);
  // Las manos llegan con el grito. El tirón sigue al cierre de los dedos.
  const beat = elapsed - SECOND_CRY;
  const clamp = smoothstep(beat, -.085, .045) - smoothstep(beat, .44, .87);
  const pull = r.jumpMotionPreference?.matches ? 0 :
    smoothstep(beat, .02, .18) - smoothstep(beat, .24, .59);
  // Sigue el grito sostenido sin ralentizar las dos embestidas iniciales.
  const lean = smoothstep(elapsed, .85, 1.72) - smoothstep(elapsed, 1.72, 2.04);
  const remaining = JUMPSCARE_DURATION - elapsed;
  const windup = 1 - smoothstep(remaining, .71, .97);
  const lunge = 1 - smoothstep(remaining, .36, .76);
  const bite = smoothstep(elapsed, BITE_CONTACT - .19, BITE_CONTACT + .05);
  const tremor = Math.sin(elapsed*77) * Math.sin(elapsed*29) * rush * (1 - lunge);
  // Limitar el acercamiento en vertical para mantener visibles ambos ojos.
  const framing = Math.min(1, r.camera.aspect * 1.55 / r.camera.zoom);
  const depth = 2.52 - rush*0.985 + recoil*0.26 - strike*0.11 - .23*pull + lean*.38 + windup*.13;
  r.jumpGroup.position.set(
    Math.sin(elapsed*24)*0.018 + tremor*0.024 - lean*.09,
    0.08 + rush*0.076 + tremor*0.029 - .046*pull,
    -depth / framing,
  );
  r.jumpGroup.rotation.set(
    0.025 + tremor*0.02,
    0.066*Math.cos(elapsed*13) + tremor*0.034,
    0.21 - rush*0.32 + strike*0.17 - .065*pull + tremor*0.043 - lean*.24,
  );
  r.specter.opening.value = -0.21 + 0.75*smoothstep(elapsed, 0, 0.12) - recoil*0.25 + tremor*0.065 - lean*.14 + windup*.15;
  r.specter.gleam.value = 0.92 + rush*0.51 + tremor*0.22;
  r.specter.drift.value = elapsed;
  r.specter.bite.value = bite;
  const projection = r.camera.projectionMatrix.elements;
  const aspect = projection[5] / projection[0];
  r.specter.gape.value = lunge * Math.min(1.45, Math.max(0, aspect - .83));
  if (lunge > 0) {
    // Seguir el centro de las dos arcadas al inclinar la cabeza para morder.
    const { lerp } = THREE.MathUtils;
    const pitch = lerp(-.67, .10, bite);
    const gap = lerp(.52, .20, bite) * projection[5];
    r.jumpGroup.position.x *= 1 - lunge;
    r.jumpGroup.position.y = lerp(r.jumpGroup.position.y, lerp(.37, .30, bite), lunge);
    r.jumpGroup.position.z = lerp(r.jumpGroup.position.z, -.61 - gap, lunge);
    r.jumpGroup.rotation.x = lerp(r.jumpGroup.rotation.x, pitch, lunge);
    r.jumpGroup.rotation.y *= 1 - lunge;
    r.jumpGroup.rotation.z *= 1 - lunge;
    r.specter.opening.value = lerp(r.specter.opening.value, -.48, bite);
  }
  r.jumpGroup.visible = bite < 1;
  r.jumpHands.visible = lunge < 1;
  const reach = .78*rush - .23*recoil + .22*strike - .18*lean;
  const grip = .24*rush - .16*recoil + .74*smoothstep(beat, -.06, .075) - .21*lean;
  if (r.jumpHands.visible) {
    poseHands(r, reach, grip, tremor, clamp + windup, lunge);
  }
}

export function setupJumpscare(r) {
  r.jumpMotionPreference = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  r.jumpGroup = new THREE.Group();
  r.jumpGroup.visible = false;
  r.specter = buildSpecter(r.jumpGroup);
  r.jumpHands = buildHands(r.specter);

  // El espectro y su fondo siempre siguen a la cámara.
  r.jumpVoid = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, toneMapped: false }),
  );
  r.jumpVoid.position.z = -8;
  r.jumpVoid.renderOrder = -1;
  r.camera.add(r.jumpVoid, r.jumpGroup, r.jumpHands);
  restJumpscare(r);
}
