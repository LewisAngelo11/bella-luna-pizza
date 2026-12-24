import { updateWalkers } from "../entities/walk.js";
import { updateCoffee, updateRegister } from "../entities/counter.js";
import { JUMPSCARE_DURATION, poseJumpscare } from "../entities/jumpscare.js";
import { noise } from "../weather.js";
import { updateExpressions } from "../entities/expressions.js";
import { poseCounterShadow } from "../entities/counterShadow.js";

export function updateFrame(r, dt, state) {
    r.t += dt;
    updateRegister(r);
    r.flicker = state.flickerIntensity || 0;
    r.doorLocked = state.doorLocked;
    r.freezerKnock = state.freezerKnock;
    r.freezerOpen = state.freezerOpen ?? r.freezerOpen;

    if (state.lookingTable6) r.table6Stare += dt;
    else r.table6Stare = Math.max(0, r.table6Stare - dt * 2);

    r.baseYaw += (r.targetBaseYaw - r.baseYaw) * Math.min(1, dt * 5);

    if (r.lookHoldX || r.lookHoldY) {
      const maxYaw = r.maxLookYaw();
      const maxPitch = r.maxLookPitch();
      const lookSpeed = r.isMobileLook?.() ? 2.58 : 1.75;
      r.targetYaw = Math.max(-maxYaw, Math.min(maxYaw, r.targetYaw + r.lookHoldX * lookSpeed * dt));
      r.targetPitch = Math.max(-maxPitch, Math.min(maxPitch, r.targetPitch + r.lookHoldY * lookSpeed * dt));
      r.lookEnabled = true;
    } else {
      const maxYaw = r.maxLookYaw();
      const maxPitch = r.maxLookPitch();
      r.targetYaw = Math.max(-maxYaw, Math.min(maxYaw, r.targetYaw));
      r.targetPitch = Math.max(-maxPitch, Math.min(maxPitch, r.targetPitch));
    }

    if (r.lookEnabled) {
      r.yaw += (r.targetYaw - r.yaw) * Math.min(1, dt * 8);
      r.pitch += (r.targetPitch - r.pitch) * Math.min(1, dt * 8);
    } else {
      r.yaw += (0 - r.yaw) * Math.min(1, dt * 3);
      r.pitch += (0 - r.pitch) * Math.min(1, dt * 3);
    }

    const breath = Math.sin(r.t * 1.2) * 0.01;
    const camZ = r.lookingBehind ? 0.55 : 0.15;
    r.camera.position.set(0, 1.62 + breath, camZ);
    r.camera.rotation.order = "YXZ";
    r.camera.rotation.y = r.baseYaw - r.yaw;
    // En landscape el viewOffset sube el mundo; un pitch leve compensa la sensación de mirar arriba
    const mobilePitch = r.isMobileLook() ? (r.isLandscape() ? -0.06 : -0.15) : 0;
    const withCustomer = r.customerGroup.visible && !r.lookingBehind && r.isMobileLook();
    // En vertical, reservar sitio para la ficha sin ocultar la silueta.
    const portraitPitch = Math.max(-0.19, Math.min(-0.095, -0.095 - (825 - r.h) * 0.0005));
    const target = withCustomer ? (r.isLandscape() ? -0.045 : portraitPitch) : 0;
    r.customerPitch += (target - r.customerPitch) * Math.min(1, dt * 9);
    r.camera.rotation.x = r.pitch + mobilePitch + r.customerPitch;

    if (state.coffeeRemaining != null) updateCoffee(r, state.coffeeRemaining, state.coffeeDuration);

    const freezerTarget = r.freezerOpen ? 1.72 : 0;
    r.freezerDoorAngle += (freezerTarget - r.freezerDoorAngle) * Math.min(1, dt * 4);
    if (r.freezerDoorPivot) r.freezerDoorPivot.rotation.y = r.freezerDoorAngle;

    const doorTarget = r.doorLocked ? 0 : 1.7;
    r.doorAngle += (doorTarget - r.doorAngle) * Math.min(1, dt * 3.5);
    if (r.doorPivot) r.doorPivot.rotation.y = r.doorAngle;
    r.backForest.visible = r.doorAngle > .002;

    const impact = state.shadowPhase && r.passage
      ? r.passage.update(dt, r.camera, !state.eyesClosed, r.jumpMotionPreference?.matches)
      : 0;
    // Evitar que la sombra oscurezca todavía más un fallo eléctrico en curso.
    const flickerMul = Math.min(1 - r.flicker * (0.55 + 0.45 * Math.sin(r.t * 40)), r.passage?.lightFactor ?? 1);
    r.lamp.intensity = 10 * flickerMul;
    const late = state.hourDecimal >= 0 && state.hourDecimal < 5;
    const flash = r.flash || 0;
    r.stormLight.value = flash;
    r.lightning.visible = flash > .01;
    r.lightning.material.opacity = Math.min(1, flash * 2);
    r.skyMaterial.color.setRGB(1 + 6*flash, 1 + 4*flash, 1 + 3*flash);
    r.windowLight.intensity = 14 + 105 * flash;
    r.hemi.intensity = (late ? 0.62 : 0.86) * flickerMul + .68 * flash;
    r.counterLight.intensity = 4.2 * flickerMul;
    r.roomLight.value = (late ? 0.81 : 1) * flickerMul;
    r.backLight.intensity = 11 * flickerMul;
    r.bulbMat.emissiveIntensity = 3 * flickerMul;
    r.shafts.drift.value = r.t;
    r.shafts.mist.value = r.quality.mode !== "eco" && r.quality.scale > 0.8;
    const ovenOn = state.ovenOn !== false;
    const pulse = noise(r.t * 3.2, 1);
    r.ovenLight.intensity = ovenOn ? 4 + pulse * 1.25 : 0;
    r.fireLight.value = r.ovenLight.intensity / 4;
    r.ovenPizza.material.emissiveIntensity = ovenOn ? .68 + pulse*.12 : 0;
    r.ovenGlow.visible = r.embers.visible = r.ovenMouth.visible = ovenOn;
    if (ovenOn) {
      r.ovenMouth.material.uniforms.time.value = r.t;
      r.ovenGlow.material.opacity = 0.53 + pulse * 0.13;
    }
    const neon = (0.9 + 0.1 * noise(r.t * 9, 5)) * flickerMul;
    r.neon.material.color.setScalar(neon);
    r.neonGlow.material.opacity = 0.52 * neon;
    r.rainMap.offset.set(r.t * 0.27, r.t * 1.12);

    // Niebla del congelador
    const openAmt = Math.min(1, Math.abs(r.freezerDoorAngle) / 1.5);
    r.freezerMist.visible = r.freezerGlow.visible = openAmt > 0.01;
    if (r.freezerMist.visible) {
      r.freezerMist.material.opacity = openAmt * 0.45;
      r.freezerGlow.material.opacity = openAmt * 0.64;
      const mp = r.freezerMist.geometry.attributes.position;
      for (let i = 0; i < mp.count; i++) {
        let z = mp.getZ(i) + openAmt * 0.35 * dt;
        let y = mp.getY(i) + 0.15 * dt;
        if (z > 1.2 || y > 2.0) {
          z = 0.3 + Math.random() * 0.2;
          y = 0.5 + Math.random() * 0.8;
        }
        mp.setZ(i, z);
        mp.setY(i, y);
      }
      mp.needsUpdate = true;
    }

    r.freezerGroup.position.x = r.freezerRestX + (r.freezerKnock ? Math.sin(r.t * 40) * .035 : 0);

    if (r.doorKnob) {
      r.doorKnob.material.color.setHex(r.doorLocked ? 0x33ff77 : 0xc83c28);
      r.doorKnob.material.emissive.setHex(r.doorLocked ? 0x22aa44 : 0x661100);
    }
    if (r.doorBolt) r.doorBolt.visible = r.doorLocked;

    // Velas parpadean
    Object.values(r.tables).forEach((t) => {
      if (t.flame) {
        t.flame.material.emissiveIntensity = 1.2 + Math.sin(r.t * 12 + t.group.position.x) * 0.5;
        t.flame.scale.y = 0.85 + Math.sin(r.t * 15) * 0.2;
      }
    });

    if (r.tables[6]?.ghost) {
      // Solo al mirar fijamente se vuelve un poco más visible (sigue siendo sutil)
      const lookBoost = Math.min(1, r.table6Stare / 3);
      const g = r.tables[6].ghost;
      g.visible = state.paranormal !== false;
      if (r.tables[6].ghostBody) r.tables[6].ghostBody.visible = g.visible;
      const pulse = Math.sin(r.t * 1.6) * 0.012;
      g.material.opacity = 0.035 + lookBoost * 0.14 + pulse;
      g.material.emissiveIntensity = 0.06 + lookBoost * 0.28;
      g.scale.setScalar(1 + lookBoost * 0.12);
      if (r.tables[6].ghostBody) {
        const body = r.tables[6].ghostBody;
        body.material.opacity = 0.025 + lookBoost * 0.1;
        body.material.emissiveIntensity = 0.04 + lookBoost * 0.18;
      }
    }

    if (r.customer?.traits?.redEyes) {
      const pulse = 1.2 + Math.sin(r.t * 6) * 0.6;
      r.iris.emissiveIntensity = pulse;
    }

    if (!state.freezeGuests) updateWalkers(r.tables, dt);
    updateExpressions(r, dt);
    for (const { head, style, expression } of r.visitors) {
      const breath = r.t * (1.85 + style.tilt) + style.height * 10;
      head.rotation.x = .023*expression.y;
      head.rotation.z = style.tilt + 0.018 * Math.sin(breath * 0.7);
      head.position.y = style.height + 0.006 * Math.sin(breath);
    }

    if (state.counterShadow) poseCounterShadow(r.counterShadowModel, state.counterShadow);

    const dpos = r.dust.geometry.attributes.position;
    for (let i = 0; i < dpos.count; i++) {
      let y = dpos.getY(i) + 0.05 * dt;
      if (y > 2.9) y = 0.1;
      dpos.setY(i, y);
      dpos.setX(i, dpos.getX(i) + Math.sin(r.t + i) * 0.12 * dt);
    }
    dpos.needsUpdate = true;

    if (r.embers.visible && r.baseYaw > 0.5) {
      const ep = r.embers.geometry.attributes.position;
      for (const e of r.emberData) {
        let y = ep.getY(e.i) + e.speed * dt;
        let x = Math.sin(r.t * 2 + e.wobble) * 0.2;
        if (y > 1.8) {
          y = 0.45;
          x = (Math.random() - 0.5) * 0.4;
        }
        ep.setY(e.i, y);
        ep.setX(e.i, x);
      }
      ep.needsUpdate = true;
    }

    if (r.jumpscare > 0) {
      r.jumpscare -= dt;
      poseJumpscare(r, JUMPSCARE_DURATION - r.jumpscare);
      if (r.jumpscare <= 0) {
        r.clearJumpscare?.();
      }
    }

    const cursor = !r.lookEnabled ? "default" : r.hoverTarget ? "pointer" : "crosshair";
    if (r.canvas.style.cursor !== cursor) r.canvas.style.cursor = cursor;
    return impact;
  }
