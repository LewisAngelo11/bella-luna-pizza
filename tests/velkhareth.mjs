import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(id, context, next) {
    if (id !== "three") return next(id, context);
    return { url: new URL("../vendor/three.module.js", import.meta.url).href, shortCircuit: true };
  },
});
const THREE = await import("three");
const { Game } = await import("../js/game.js");
const { AudioEngine } = await import("../js/audio.js");
const { VelkharethPassage } = await import("../js/render/entities/velkharethPassage.js");

const camera = new THREE.PerspectiveCamera(68, 1, .05, 50);
const passage = new VelkharethPassage(new THREE.Group(), { value: null });
function cross(back, lane, direction, duration, { away=false, closed=false, reduced=false } = {}) {
  const facingBack = back !== away;
  camera.position.set(0, 1.62, facingBack ? .55 : .15);
  passage.start(back, direction, lane, duration);
  let hits = 0, shake = 0, light = 1;
  for (let i = 0; i < 180; i++) {
    camera.rotation.set(0, facingBack ? Math.PI : 0, 0, "YXZ");
    const impact = passage.update(1/60, camera, !closed, reduced);
    if (impact) {
      hits++;
      assert.equal(impact, back ? -direction : direction);
    }
    shake = Math.max(shake, Math.abs(camera.rotation.x));
    light = Math.min(light, passage.lightFactor);
    if (i === 89) {
      assert.equal(passage.group.visible, false);
      assert.ok(passage.lightFactor > .2 && passage.lightFactor < .7);
    }
  }
  assert.equal(hits, away || closed ? 0 : 1);
  assert.equal(shake > .09, hits === 1 && !reduced);
  assert.equal(camera.rotation.x, 0);
  assert.equal(light, .2);
  assert.equal(passage.lightFactor, 1);
  assert.equal(passage.group.visible, false);
}

for (const aspect of [9/19, 16/9, 19/9]) {
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  for (const back of [false,true]) for (const lane of [0,1,2]) {
    for (const dir of [-1,1]) for (const duration of [.55,1.07]) {
      cross(back, lane, dir, duration);
      cross(back, lane, dir, duration, { away:true });
      cross(back, lane, dir, duration, { closed:true });
      cross(back, lane, dir, duration, { reduced:true });
    }
  }
}
console.log("288 cruces · visibilidad, sacudida, movimiento reducido y luz correctos");

for (const reduced of [false, true]) {
  passage.start(false, 1, 0, .8);
  passage.update(.8 * 1.23, camera, false, reduced);
  assert.equal(passage.group.visible, false);
  assert.equal(passage.lightFactor, .2);
  passage.update(.12, camera, false, reduced);
  const firstRise = passage.lightFactor;
  passage.update(.18, camera, false, reduced);
  assert.equal(firstRise > passage.lightFactor, !reduced);
  passage.update(.45, camera, false, reduced);
  assert.ok(Math.abs(passage.lightFactor - .6) < .001);
  passage.update(.76, camera, false, reduced);
  assert.equal(passage.lightFactor, 1);
}

const noop = () => {};
const el = { classList:{ add:noop, remove:noop, toggle:noop }, style:{} };
globalThis.document = { getElementById:()=>el };
AudioEngine.prepareJumpscare = noop;
const tables = [], sounds = [], messages = [];
const renderer = {
  setLookingBehind:noop, setFreezerOpen:noop, setOvenOn:noop,
  setEntryQueue:noop, resetRegister:noop, setCustomer:noop, setPizzaReady:noop,
  setTableGuest(table, customer) { tables.push([table,customer]); },
  passage,
  update(dt, state) {
    camera.rotation.set(0,0,0);
    return state.shadowPhase && passage.update(dt, camera, !state.eyesClosed, false);
  },
};
const game = Object.assign(Object.create(Game.prototype), {
  night:6, renderer, orderVoice:{stop:noop},
  audio:{ init:noop, resume:noop, startAmbience:noop, winChime:noop, knock:noop, noiseBurst:noop,
    shadowPass(dir, duration) { sounds.push([dir,duration]); } },
  updateShiftNight:noop, showScreen:noop, syncBehindControls:noop, syncLookPadLift:noop,
  updateStorm:noop, updateClockUI:noop, updateBanners:noop, clearWarningEvent:noop,
  hideInfoBanner:noop, hideWarningBanner:noop,
  showInfo(text) { messages.push(text); },
  saveNight(){ assert.fail("La prueba modificó la campaña"); },
  die(){ assert.fail("Una sombra causó la derrota"); },
});
await game.startShift();
messages.length = 0;
Object.assign(game, {
  timeMinutes:1619.99, currentCustomer:{}, customerAttendTimer:4.99, waitingCustomers:[{}],
  coffeeCooldown:7, fear:30, pizzaOrders:[{table:1,remaining:0},{table:4,remaining:2}],
});
game.update(.05);
assert.equal(game.phaseStarted,true);
assert.equal(game.coffeeCooldown,6.95);
assert.equal(game.currentCustomer,null);
assert.deepEqual(game.waitingCustomers,[]);
assert.deepEqual(tables,[[1,null],[4,null]]);
assert.deepEqual(messages,[]);
assert.equal(game.fear,30);
game.spawnCustomer();
game.queuePizza({});
assert.equal(game.currentCustomer,null);
assert.deepEqual(game.pizzaOrders,[]);
let scheduled = 0;
renderer.startShadow = () => { scheduled++; };
game.shadowIn = 0;
game.scheduleShadow(0);
assert.equal(scheduled, 1);
assert.ok(game.shadowIn >= 4.5 && game.shadowIn < 6.5);
game.scheduleShadow(4);
assert.equal(scheduled, 1);
game.scheduleShadow(6);
assert.equal(scheduled, 2);

game.flickerIntensity = 1;
game.shadowIn = 0;
game.scheduleShadow(.05);
assert.equal(scheduled, 2);
assert.equal(game.shadowIn, 0);
game.flickerIntensity = 0;

for (const [event, active] of [
  ["freezerKnock", true], ["freezerOpen", true],
  ["ovenOn", false], ["doorLocked", false], ["phoneActive", true],
  ["table6Timer", 2], ["storm", {}], ["counterShadow", { age:1 }],
]) {
  const previous = game[event];
  game[event] = active;
  game.shadowIn = 0;
  const previousCount = scheduled;
  game.scheduleShadow(.05);
  assert.equal(scheduled, previousCount + 1, event);
  game[event] = previous;
}
renderer.startShadow = () => passage.start(false, 1, 1, .75);
let stormUpdates = 0;
game.updateStorm = () => { stormUpdates++; };
Object.assign(game, {
  doorAutoNextIn:20, ovenEventTimer:20, freezerAutoNextIn:20, phoneNextIn:20,
  freezerKnockTimer:.01, flickerTimer:.01, saturdayBreak:0, shadowIn:0, coffeeCooldown:5,
});
for (let i = 0; i < 90; i++) game.update(1/60);
assert.equal(passage.group.visible, false);
assert.equal(game.shadowActive, true);
assert.equal(game.flickerIntensity, 0);
assert.equal(game.flickerTimer, 0);
assert.equal(game.freezerKnock, true);
assert.equal(stormUpdates, 90);
assert.ok(game.phoneNextIn < 20);
assert.ok(Math.abs(game.coffeeCooldown - 3.5) < .001);
for (let i = 0; i < 65; i++) game.update(1/60);
assert.equal(game.shadowActive, false);
assert.equal(game.flickerIntensity, 1);
const ambushes = [];
const startPassage = renderer.startShadow;
renderer.startShadow = behind => ambushes.push(behind);
game.counterShadowIn = Infinity;
const random = Math.random;
try {
  for (const [roll, behind] of [[.1, true], [.8, false]]) {
    renderer.lookingBehind = behind;
    game.flickerIntensity = 1;
    game._flickerLeft = .01;
    game.shadowIn = 0;
    game.setEyesClosed(true);
    game.update(.02);
    assert.equal(game.flickerIntensity, 0);
    assert.equal(game.awaitingFlickerReopen, true);
    game.scheduleShadow(.05);
    assert.equal(ambushes.length, behind ? 0 : 1);
    Math.random = () => roll;
    game.setEyesClosed(false);
    game.setEyesClosed(false);
    assert.deepEqual(ambushes, [true]);
    assert.ok(game.shadowIn >= (behind ? 4.5 : 1.25));
    assert.equal(game.awaitingFlickerReopen, false);
    Math.random = random;
  }
  Object.assign(game, { eyesClosed:true, awaitingFlickerReopen:true, paused:true });
  Math.random = () => 0;
  game.setEyesClosed(false);
  assert.deepEqual(ambushes,[true]);
  assert.equal(game.awaitingFlickerReopen, false);
} finally {
  Math.random = random;
  renderer.startShadow = startPassage;
  renderer.lookingBehind = false;
  game.paused = false;
}
sounds.length = 0;
game.manualShadows = game.devPhase = true;
game.counterShadowIn = Infinity;
const start = game.timeMinutes;
for (const fear of [30,94,95,98,99]) {
  game.fear = fear;
  passage.start(false, 1, 1, .75);
  for (let i=0; i<90; i++) game.update(1/60);
  assert.equal(game.fear, Math.min(99, fear + 5));
  assert.equal(game.timeMinutes,start);
}
assert.deepEqual(sounds, Array.from({ length: 5 }, () => [1, .75]));
game.manualShadows = false;
game.timeMinutes = 1799.99;
game.update(.05);
assert.equal(game.playing,false);
console.log("Transición sin penalización, un sonido por sombra, cordura mínima y progreso de prueba correctos");

await game.startShift();
Object.assign(game, {
  shadowIn: Infinity, counterShadowIn: Infinity, freezerAutoNextIn: Infinity,
  freezerKnockTimer: Infinity, phoneNextIn: Infinity, saturdayBreak: 1.5,
  flickerTimer: 0, doorLocked: false, ovenOn: false, eventCooldown: 2, ovenOffDeadline: 3,
});
game.update(.05);
assert.equal(game.flickerIntensity, 1);
assert.equal(game.fear, 10);
const { eventCooldown, ovenOffDeadline } = game;
game.setEyesClosed(true);
game.update(.05);
assert.equal(game.eventCooldown, eventCooldown);
assert.equal(game.ovenOffDeadline, ovenOffDeadline);
game._flickerLeft = .01;
game.update(.05);
game.update(.05);
assert.ok(game.eventCooldown > eventCooldown && game.ovenOffDeadline < ovenOffDeadline);

const { buildCounterShadow, poseCounterShadow } = await import("../js/render/entities/counterShadow.js");
const model = buildCounterShadow();
const buttons = [];
globalThis.document.createElement = () => ({});
globalThis.document.getElementById = id => id === "action-buttons"
  ? { appendChild(button) { buttons.push(button); } } : el;
game.audio.click = noop;
const cues = [];
game.audio.counterSound = cue => cues.push(cue);
game.audio.fadeCounterGrowl = duration => {
  assert.ok(duration > 1.42 && duration < 2.15);
  cues.push("fade");
};
game.die = reason => { game.playing = false; assert.equal(reason, "customer"); };
for (const choice of ["Tomar pedido", "Rechazar", "Servir sin mirar", "Dar pan de ajo"]) {
  buttons.length = 0;
  cues.length = 0;
  await game.startShift();
  game.freezerAutoNextIn = game.freezerKnockTimer = 100;
  game.flickerTimer = Infinity;
  passage.start(false, 1, 1, .75);
  game.testCounterShadow();
  game.update(.05);
  assert.ok(game.counterShadow && game.shadowActive);
  passage.clear();
  game.shadowIn = Infinity;
  game.fear = 0;
  assert.ok(!game.doorLocked && !game.ovenOn);
  poseCounterShadow(model, game.counterShadow);
  assert.ok(!model.eyes.visible && model.root.position.y < -.5);
  for (let i=0; i<18; i++) game.update(.05);
  poseCounterShadow(model, game.counterShadow);
  assert.ok(model.eyes.visible && model.root.position.y === 0);
  assert.equal(model.uniforms.eyeWhite.value, 0);
  model.root.updateMatrixWorld();
  const eyeHeight = x => new THREE.Vector3(x,0,0).applyMatrix4(model.eyes.matrixWorld).y;
  assert.equal(eyeHeight(-.192), eyeHeight(.192));
  assert.deepEqual(cues, ["growl"]);
  assert.equal(buttons.length,4);
  assert.equal(game.pizzaOrders.length,0);
  for (let i=0; i<55; i++) game.update(.05);
  assert.equal(game.fear,0);
  for (let i=0; i<8; i++) game.update(.05);
  assert.equal(game.fear,10);
  for (let i=0; i<60; i++) game.update(.05);
  assert.equal(game.fear,20);
  assert.equal(game.ovenOffDeadline,5);
  assert.equal(game.eventCooldown,0);
  buttons.find(btn => btn.textContent.includes(choice)).onclick();
  assert.equal(game.playing, choice === "Dar pan de ajo");
}
for (let i=0; i<25; i++) game.update(.05);
poseCounterShadow(model, game.counterShadow);
assert.deepEqual(cues, ["growl", "fade"]);
assert.ok(model.delivery.plate.visible && model.delivery.plate.position.z < .4);
assert.ok(game.ovenOffDeadline < 4 && game.eventCooldown > 1);
for (let i=0; i<20; i++) game.update(.05);
assert.equal(game.currentCustomer,null);
assert.equal(game.counterShadow,null);
assert.deepEqual(cues, ["growl", "fade", "laugh"]);
assert.equal(game.fear,30);
for (const choice of ["Tomar pedido", "Dar pan de ajo", "Servir sin mirar", "Rechazar"]) {
  buttons.length = 0;
  cues.length = 0;
  await game.startShift();
  game.manualShadows = true;
  game.testCounterShadow(true);
  for (let i = 0; i < 21; i++) game.update(.05);
  assert.equal(game.counterShadow.whiteEyes, true);
  poseCounterShadow(model, game.counterShadow);
  assert.ok(model.eyes.visible && model.uniforms.eyeWhite.value > .95);
  for (let i = 0; i < 6; i++) game.update(.05);
  poseCounterShadow(model, game.counterShadow);
  assert.equal(model.uniforms.eyeWhite.value, 0);
  buttons.find(btn => btn.textContent.includes(choice)).onclick();
  assert.equal(game.playing, choice === "Rechazar");
}
assert.equal(game.refusedCount, 1);
for (let i = 0; i < 25; i++) game.update(.05);
poseCounterShadow(model, game.counterShadow);
assert.ok(game.counterShadow.resolved && !model.delivery.plate.visible);
for (let i = 0; i < 20; i++) game.update(.05);
assert.equal(game.counterShadow, null);
assert.deepEqual(cues, ["growl", "fade", "laugh"]);
// La retirada repite el sabotaje sólo sobre el equipo que ya se reparó.
for (const doorLocked of [true, false]) {
  for (const ovenOn of [true, false]) {
    Object.assign(game, { doorLocked, ovenOn, fear:0, eventCooldown:2, ovenOffDeadline:1.5,
      counterShadow:{ age:1, resolved:true, exitTime:1.4 } });
    game.updateCounterShadow(.05);
    assert.ok(!game.doorLocked && !game.ovenOn);
    assert.equal(game.eventCooldown, doorLocked ? 0 : 2);
    assert.equal(game.ovenOffDeadline, ovenOn ? 5 : 1.5);
    assert.equal(game.fear, doorLocked && ovenOn ? 0 : 10);
    game.updateCounterShadow(.05);
    assert.equal(game.eventCooldown, doorLocked ? 0 : 2);
    assert.equal(game.ovenOffDeadline, ovenOn ? 5 : 1.5);
    assert.equal(game.fear, doorLocked && ovenOn ? 0 : 10);
  }
}
console.log("Sombra del mostrador · aparición, espera, cuatro respuestas, entrega y retirada correctas");
