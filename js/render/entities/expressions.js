import { MathUtils } from "three";
import { seeded } from "../texUtils.js";

// El parpadeo no consume el azar de las visitas, los pedidos ni los eventos.
const random = seeded(9735);
export function resetBlink(person, index) {
  person.expression.set(0,0,0);
  person.blinkTime = -(.65 + random()*.85 + index*1.1);
  person.blinkDuration = .17 + .055*random();
}

function updateBlink(person, dt) {
  person.blinkTime += dt;
  const t = person.blinkTime / person.blinkDuration;
  person.expression.x = MathUtils.smoothstep(t,0,.32) - MathUtils.smoothstep(t,.43,1);
  if (t >= 1) {
    person.blinkTime = -(1.95 + random()*3.35);
    person.blinkDuration = .17 + .055*random();
  }
}

export function updateExpressions(r, dt) {
  for (const group of r.entryQueue.values()) {
    for (const walker of group.userData.walkers) updateBlink(walker.person, dt);
  }
  for (const table of Object.values(r.tables)) {
    if (!table.walkers) continue;
    for (const walker of table.walkers) updateBlink(walker.person, dt);
  }
  if (!r.visitors.length) return;
  for (const person of r.visitors) updateBlink(person, dt);

  // El audio es el único reloj del gesto. Sin saludo (o durante la carga)
  // la expresión vuelve a su forma original, incluida la sonrisa anómala.
  const pose = r.visitors[0].expression;
  const greeting = r.speech.greeting;
  pose.y = pose.z = 0;
  if (greeting) {
    const { clock, start, curve, rounding } = greeting;
    const t = Math.max(0, clock.currentTime - start);
    const frame = t*60;
    const i = Math.floor(frame);
    pose.y = MathUtils.lerp(curve[i] ?? 0, curve[i+1] ?? 0, frame-i);
    pose.z = pose.y * MathUtils.lerp(rounding[i] ?? 0, rounding[i+1] ?? 0, frame-i);
  }
  if (r.teethGroup.visible) r.teethGroup.morphTargetInfluences[0] = pose.y;
}
