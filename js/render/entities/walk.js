import { poseArms } from "./customerModels.js";
import { figurePart } from "../figure.js";
import * as THREE from "three";

const ease = THREE.MathUtils.smoothstep;
const fabric = new THREE.MeshStandardMaterial({ color: 0x241e28 });
const shoe = new THREE.MeshStandardMaterial({ color: 0x130f10 });
const limb = new THREE.CylinderGeometry(.078, .067, 1, 8);
const boot = new THREE.BoxGeometry(.145, .095, .25);

export function buildWalker(person) {
  const body = new THREE.Group();
  const hipHeight = .72 * person.style.height / 1.73;
  person.root.position.y = -hipHeight;
  body.add(person.root);
  const legs = [-1, 1].map(side => {
    const hip = new THREE.Group();
    // La cadera sigue al torso también al inclinarse y acercarse a la barra.
    hip.position.set(side * .102 * person.style.build, hipHeight, 0);
    hip.scale.x = person.style.build;
    const knee = new THREE.Group();
    knee.position.y = -hipHeight/2;
    hip.add(knee);
    for (const joint of [hip, knee]) {
      const segment = new THREE.Mesh(limb, fabric);
      segment.scale.y = hipHeight/2;
      segment.position.y = -hipHeight/4;
      joint.add(segment);
    }
    const foot = new THREE.Mesh(boot, shoe);
    foot.position.set(0, .05-hipHeight/2, .05);
    knee.add(foot);
    person.root.add(hip);
    return { hip, knee, foot, side };
  });
  return { body, person, hipHeight, legs };
}

// Coordenadas locales de cada mesa. Entrar por la esquina libre del pasillo.
function route(entry, table, seat, start) {
  const corner = table === 1 ? 1 : -1;
  const aisle = new THREE.Vector3(corner*1.08, 0, 1.2);
  const path = [start.clone()];
  // Reservar el centro para la fila. Salir por el costado del mostrador.
  const exitX = table === 1 ? -1.18 : 1.16;
  path.push(new THREE.Vector3(exitX,0,-3.62).sub(entry.group.position));
  if (table === 1) path.push(new THREE.Vector3(.7,0,3.5));
  if (table === 2) path.push(new THREE.Vector3(-.82,0,3.4));
  path.push(aisle);
  // Rodear el borde por el lado de la silla elegida.
  const side = seat === 1 ? 1 : seat === 3 ? -1 : corner;
  if (side !== corner) {
    path.push(new THREE.Vector3(0,0,1.56), new THREE.Vector3(side*1.08,0,1.24));
  }
  if (seat === 2) {
    path.push(new THREE.Vector3(side*1.46,0,0), new THREE.Vector3(side*1.06,0,-1.12));
  }
  const rotation = entry.seats[seat].quaternion;
  path.push(new THREE.Vector3(0,0,.82).applyQuaternion(rotation));
  return new THREE.CatmullRomCurve3(path);
}

export function startWalk(w, entry, table, seat, index, count) {
  const side = count === 1 ? 0 : index ? 1 : -1;
  const start = new THREE.Vector3(side*.337,0,-2.25-(index ? .135 : 0));
  start.sub(entry.group.position);
  w.entering = false;
  w.path = route(entry, table, seat, start);
  w.length = w.path.getLength();
  w.duration = w.length / (count === 1 ? 1.56 : 1.38);
  const leader = table === 1 ? 0 : count-1;
  w.age = index === leader ? 0 : -.85;
  w.initialYaw = -side*.17;
  w.finalYaw = entry.seats[seat].rotation.y + Math.PI;
  w.body.rotation.y = w.initialYaw;
  pose(w, 0);
}

const direction = new THREE.Vector3();
function pose(w, dt) {
  w.age += dt;
  const t = Math.max(0, w.age);
  const progress = Math.min(1, Math.max(0, (t-.43)/w.duration));
  const arrival = t-.43-w.duration;
  const sitting = w.entering ? 0 : ease(arrival,.38,1.04);
  const stride = ease(t,.32,.66)*(1-ease(arrival,-.38,0));
  const phase = progress*w.length*5.6;
  const { body } = w;
  w.path.getPointAt(progress, body.position);
  w.path.getTangentAt(progress, direction);
  const yaw = arrival >= 0 ? w.finalYaw : Math.atan2(direction.x,direction.z);
  const delta = yaw-body.rotation.y;
  body.rotation.y += Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*11);
  const support = w.entering ? ease(arrival,-.29,.21) : 1-ease(t,0,.32);
  animateStride(w, phase, stride, sitting, support);
  body.position.x += Math.sin(w.finalYaw)*(-.11*sitting);
  body.position.z += Math.cos(w.finalYaw)*(-.11*sitting);
  if (sitting === 1 || (w.entering && arrival >= .25)) {
    body.rotation.y = w.finalYaw;
    w.path = null;
  }
}

function animateStride(w, phase, stride, sitting, support) {
  const { body, hipHeight, person } = w;
  body.position.y = THREE.MathUtils.lerp(hipHeight,.55,sitting) + .026*stride*Math.sin(2*phase);
  person.root.rotation.z = .034*stride*Math.sin(phase);
  person.head.rotation.z = person.style.tilt;
  if (person.limbs) {
    person.root.position.z = support*person.counterOffset;
    poseArms(person, stride*Math.sin(phase), support, sitting);
  }
  body.rotation.x = .075*stride + .17*Math.sin(Math.PI*sitting);
  for (const { hip, knee, foot, side } of w.legs) {
    const swing = side*Math.sin(phase);
    hip.rotation.x = -.53*stride*swing - 1.42*sitting;
    knee.rotation.x = .68*stride*Math.max(0,side*Math.cos(phase)) + 1.42*sitting;
    knee.scale.y = THREE.MathUtils.lerp(1, .99/hipHeight-.15, sitting);
    foot.rotation.x = -hip.rotation.x-knee.rotation.x;
  }
}

// Cada visitante ocupa un lugar físico. El siguiente avanza hasta el límite
// que deja la persona de delante, incluso durante el cruce de la puerta.
export function advanceQueue(r, dt, canServe) {
  let limit = -5.1;
  let first = true;
  let atCounter = false;
  let doorwayBusy = false;
  for (const group of r.entryQueue.values()) {
    const walkers = group.userData.walkers;
    const serving = first && canServe;
    if (serving) atCounter = true;
    walkers.forEach((walker, index) => {
      const p = walker.body.position;
      if (p.z < -11.4) doorwayBusy = true;
      const target = serving ? -2.25-index*.135 : limit;
      const speed = p.z < -13.2 && r.entryDoor.rotation.y > -1.18 ? 0 : 1.85;
      const step = Math.min(speed*dt, Math.max(0,target-p.z));
      p.z += step;
      walker.distance += step;
      const side = walkers.length === 1 ? 0 : index ? 1 : -1;
      const spread = serving ? ease(p.z,-4.7,-3.25) : 0;
      p.x = side*.337*spread;
      walker.body.rotation.y = -side*.17*spread;
      const support = serving ? ease(p.z, target-.64, target) : 0;
      animateStride(walker, walker.distance*5.6, step > 0 ? Math.min(1,(target-p.z)*3) : 0, 0, support);
      if (serving && p.z < target-.001) atCounter = false;
      limit = Math.min(-5.1,p.z-1.05);
    });
    first = false;
  }
  const rotation = r.entryDoor.rotation;
  rotation.y = THREE.MathUtils.damp(rotation.y, doorwayBusy ? -1.47 : 0, 6, dt);
  return atCounter;
}

export function updateWalkers(tables, dt) {
  for (const entry of Object.values(tables)) {
    if (!entry.walkers) continue;
    for (const walker of entry.walkers) {
      if (walker.path) pose(walker, dt);
    }
  }
}

// El grupo del cliente tiene su origen en el mostrador.
function standingWalker(r, person) {
  const walker = person.walker ??= buildWalker(person);
  person.root.position.set(0,-walker.hipHeight,0);
  person.root.rotation.set(0,0,0);
  walker.body.add(person.root);
  r.customerGroup.add(walker.body);
  walker.entering = true;
  walker.age = 0;
  return walker;
}

export function startArrival(r) {
  const walkers = r.visitors.map((person, index) => {
    const walker = standingWalker(r, person);
    const side = r.visitors.length === 1 ? 0 : index ? 1 : -1;
    walker.path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0,0,-11.65-index*.98),
      new THREE.Vector3(0,0,-10),
      new THREE.Vector3(0,0,-6.7),
      new THREE.Vector3(side*.28,0,-3.5),
      new THREE.Vector3(side*.337,0,index ? -.135 : 0),
    ]);
    walker.length = walker.path.getLength();
    walker.duration = walker.length/1.85;
    walker.finalYaw = -side*.17;
    walker.body.rotation.set(0,0,0);
    pose(walker,0);
    return walker;
  });
  r.customerShadow.visible = false;
  r.arrival = { age: 0, walkers };
}

export function advanceArrival(r, dt) {
  const arrival = r.arrival;
  if (!arrival) return false;
  arrival.age += dt;
  const t = arrival.age;
  const closeAt = arrival.walkers.length === 2 ? 2.05 : 1.55;
  r.entryDoor.rotation.y = -1.47*ease(t,0,.65)*(1-ease(t,closeAt,closeAt+.82));
  for (const walker of arrival.walkers) {
    if (walker.path) pose(walker,dt);
  }
  if (arrival.walkers.some(walker => walker.path)) return false;
  r.setCustomer(r.customer);
  return true;
}

// Una sola malla para el plato, el pan tostado y los trocitos de ajo y perejil.
export function garlicPlate() {
  const plate = figurePart();
  plate.oval(0xeee4cc, 0,0,0, 202,17,136);
  plate.oval(0x9e3827, 0,9,0, 184,10,121);
  for (let i = -1; i <= 1; i++) {
    const x = i*102;
    plate.oval(0xad5420, x,43,0, 49,34,95);
    plate.oval(0xffce68, x,58,0, 44,23,87);
    for (let j = 0; j < 8; j++) {
      const z = j*17-60;
      const y = 81 - .0016*z*z;
      plate.oval(j%3 ? 0x436324 : 0xfff4b4, x+21*Math.sin(j*5+i),y,z, 6,4,8);
    }
  }
  return plate.mesh(new THREE.MeshStandardMaterial({vertexColors:true}));
}

function forearms(person) {
  const part = figurePart();
  part.oval(person.style.coat,0,0,145, 72,74,175);
  part.oval(person.style.skin,0,0,332, 59,48,74);
  const arm = part.mesh(new THREE.MeshStandardMaterial({vertexColors:true}));
  return [-1,1].map(side => {
    const sleeve = side === 1 ? arm : arm.clone();
    sleeve.rotation.order = "YXZ";
    sleeve.rotation.y = -side*.43;
    sleeve.position.set(side*.315*person.style.build,1.09*person.style.height/1.73,0);
    person.root.add(sleeve);
    return sleeve;
  });
}

export function prepareGarlic(r) {
  const main = r.visitors[0];
  const arms = main.arms ??= forearms(main);
  const plate = r.garlicPlate ??= garlicPlate();
  main.root.add(plate);
  return { arms, plate };
}

export function startDeparture(r, withGarlic) {
  const delay = withGarlic ? 1.55 : .15;
  const delivery = withGarlic ? prepareGarlic(r) : null;
  const walkers = r.visitors.map((person, i) => {
    const w = standingWalker(r,person);
    const side = r.visitors.length === 1 ? 0 : i ? 1 : -1;
    const lane = side || 1;
    w.path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side*.337,0,i ? -.135 : 0),
      new THREE.Vector3(lane*.98,0,-1.4),
      new THREE.Vector3(lane*.98,0,-6),
      new THREE.Vector3(lane*.48,0,-9),
      new THREE.Vector3(0,0,-10.8),
      new THREE.Vector3(0,0,-13.3),
    ]);
    w.length = w.path.getLength();
    w.duration = w.length/2.15;
    w.age = -delay-i*.85;
    w.finalYaw = Math.PI;
    w.body.rotation.set(0,-side*.17,0);
    pose(w,0);
    return w;
  });
  r.departure = { walkers, delivery, delay, age:0 };
  advanceDeparture(r,0);
}

function poseGarlic({ arms, plate }, t) {
  const slide = ease(t,0,1);
  const lift = ease(t,.88,1.45);
  const reach = ease(t,.46,1.05);
  const height = arms[0].position.y;
  const angle = THREE.MathUtils.lerp(1.54,Math.asin((height-.99)/.332),reach) - .42*lift;
  for (const arm of arms) arm.rotation.x = angle;
  plate.position.set(0, THREE.MathUtils.lerp(1.04,height-.332*Math.sin(angle)+.05,lift)
    + .105*Math.sin(Math.PI*slide), 1.54-1.17*slide-.07*lift);
  plate.rotation.x = .18*Math.sin(Math.PI*slide)+.09*lift;
}

export function advanceDeparture(r,dt) {
  const departure = r.departure;
  const { walkers, delivery, delay } = departure;
  const t = departure.age += dt;
  if (delivery) poseGarlic(delivery,t);
  if (t >= delay + .4) r.customerShadow.visible = false;
  for (const w of walkers) {
    if (w.age + dt <= 0) w.age += dt;
    else if (w.path) pose(w,dt);
  }
  const first = walkers[0].body.position.z;
  const last = walkers[walkers.length-1].body.position.z;
  const open = ease(-first,7.35,9.1)*(1-ease(-last,11.45,13.25));
  r.entryDoor.rotation.y = r.entryQueue.size ? Math.min(r.entryDoor.rotation.y,-1.47*open) : -1.47*open;
  return walkers.every(w => !w.path);
}
