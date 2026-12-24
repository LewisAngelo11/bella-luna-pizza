import assert from "node:assert/strict";
import { readCampaign, witchingHour, CUSTOMERS, ANOMALIES, createCustomerPicker, createOrderPicker, customerVisit, ruleAtService } from "../js/rules.js";
import { listPreviewCustomerIds, parseDevPreview, resolvePreviewCustomer } from "../js/devPreview.js";

const responses = {
  normal: "serve_pizza",
  no_shadow: "refuse",
  red_eyes: "serve_garlic",
  too_many_teeth: "serve_lookaway",
  fake_manager: "refuse",
  wrong_pineapple_early: "serve_pizza",
  pineapple_after: "refuse",
};

function checkOrder(c) {
  assert.ok(c.order?.trim());
  assert.equal(/piña|hawaiana/i.test(c.order), c.traits.wantsPineapple);
  assert.equal(/el gerente me mandó/i.test(c.order), c.traits.claimsManager);
  if (c.traits.wantsPineapple) assert.match(c.order, /piña/i);
  if (c.traits.claimsManager) assert.equal(c.id, "apron");
}

for (const person of CUSTOMERS) {
  for (const event of [null, ...ANOMALIES]) {
    const c = customerVisit(person, event);
    if (event?.id === "fake_manager" && person.id !== "apron") {
      assert.equal(c, null);
      assert.equal(resolvePreviewCustomer(person.id, event.id).id, "apron");
      continue;
    }
    assert.equal(c.label, person.label);
    assert.equal(c.desc, person.desc);
    assert.equal(c.correct, responses[c.eventId]);
    assert.equal(c.anomaly, !!event);
    assert.equal(c.traits.shadow, c.eventId !== "no_shadow");
    assert.equal(c.traits.redEyes, c.eventId === "red_eyes");
    assert.equal(c.traits.tooManyTeeth, c.eventId === "too_many_teeth");
    assert.equal(c.traits.claimsManager, c.eventId === "fake_manager");
    assert.equal(c.traits.wantsPineapple, c.eventId.includes("pineapple"));
    checkOrder(c);
    const preview = resolvePreviewCustomer(person.id, c.eventId);
    checkOrder(preview);
    assert.deepEqual({ ...preview, order: c.order }, c);
    if (!c.traits.claimsManager) {
      const next = resolvePreviewCustomer(person.id, c.eventId);
      checkOrder(next);
      assert.notEqual(next.order, preview.order);
    }
  }
}

const early = ANOMALIES.find(a => a.id === "wrong_pineapple_early");
const late = ANOMALIES.find(a => a.id === "pineapple_after");
const pending = customerVisit(CUSTOMERS[0], early);
const originalOrder = pending.order;
assert.equal(ruleAtService(pending, 23).correct, "serve_pizza");
assert.equal(ruleAtService(pending, 0).correct, "refuse");
assert.equal(ruleAtService(pending, 0).wrongDeath, late.wrongDeath);
assert.equal(pending.order, originalOrder);
// La misma frase puede aparecer antes y después de medianoche.
assert.equal(customerVisit(CUSTOMERS[0], early, createOrderPicker(() => 0)).order,
             customerVisit(CUSTOMERS[0], late, createOrderPicker(() => 0)).order);

// Cada turno empieza sin memoria. La semilla sólo se usa en esta prueba.
let seed = 573;
const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
const combinations = new Set();
const pizzas = new Set(), pineapples = new Set();
const ordersByFace = new Map(CUSTOMERS.map(c => [c.id, new Set()]));
for (let shift = 0; shift < 500; shift++) {
  const draw = createCustomerPicker(random);
  const lastFaces = new Map();
  const recent = [], lastOrders = new Map();
  let previous;
  for (const hour of [22, 23, 0, 1, 2, 3, 4, 5]) {
    for (let i = 0; i < 3; i++) {
      const c = draw(hour, random() * 100);
      assert.notEqual(c.id, previous?.id);
      checkOrder(c);
      assert.equal(ruleAtService(c, hour).correct, responses[c.eventId]);
      if (!c.traits.claimsManager) {
        assert.ok(!recent.includes(c.order));
        assert.notEqual(lastOrders.get(c.id), c.order);
        lastOrders.set(c.id, c.order);
        recent.push(c.order);
        if (recent.length > 3) recent.shift();
        if (c.traits.wantsPineapple) pineapples.add(c.order);
        else {
          pizzas.add(c.order);
          ordersByFace.get(c.id).add(c.order);
        }
      }
      if (c.eventId === "fake_manager") {
        assert.equal(c.id, "apron");
        assert.match(c.order, /El gerente me mandó/);
        assert.equal(c.correct, "refuse");
      } else if (c.anomaly) {
        assert.notEqual(c.id, lastFaces.get(c.eventId));
        lastFaces.set(c.eventId, c.id);
      }
      if (hour === 22) assert.equal(c.eventId, "normal");
      if (hour === 3) assert.ok(c.anomaly);
      if (c.traits.wantsPineapple) assert.equal(c.correct, hour < 6 ? "refuse" : "serve_pizza");
      combinations.add(c.id + "/" + c.eventId);
      previous = c;
    }
  }
}
assert.equal(combinations.size, 61);
assert.ok(pizzas.size >= 18 && pineapples.size >= 6);
for (const orders of ordersByFace.values()) assert.deepEqual(orders, pizzas);
assert.ok(combinations.has("apron/normal"));
assert.deepEqual(listPreviewCustomerIds("fake_manager"), ["apron"]);

globalThis.location = { hostname: "localhost" };
for (const kind of ["dev", "thursday", "friday", "velkhareth", "shadows"]) {
  assert.deepEqual(parseDevPreview("?preview="+kind), { kind });
}
assert.equal(parseDevPreview("?preview=shadow").eventId, "no_shadow");
assert.deepEqual(parseDevPreview("?preview=jumpscare"), { kind: "jumpscare" });
assert.deepEqual(parseDevPreview("?preview=jumscare"), { kind: "jumpscare" });
for (const [query, face, event] of [
  ["?preview=normal", "nurse", "normal"],
  ["?preview=customer&id=couple", "couple", "normal"],
  ["?preview=courier&anomaly=shadow", "courier", "no_shadow"],
  ["?preview=teeth&face=hood", "hood", "too_many_teeth"],
  ["?preview=manager", "apron", "fake_manager"],
  ["?preview=manager&face=nurse", "apron", "fake_manager"],
  ["?preview=couple&anomaly=fake_manager", "apron", "fake_manager"],
]) {
  assert.deepEqual(parseDevPreview(query), { kind: "customer", id: face, eventId: event });
}
assert.equal(parseDevPreview("?preview=customer&id=red_eyes").eventId, "red_eyes");
assert.equal(parseDevPreview("?preview=no_shadow&face=unknown"), null);
globalThis.location.hostname = "example.com";
assert.equal(parseDevPreview("?preview=dev"), null);
assert.equal(parseDevPreview("?preview=thursday"), null);
assert.equal(parseDevPreview("?preview=friday"), null);
assert.equal(parseDevPreview("?preview=velkhareth"), null);
assert.equal(parseDevPreview("?preview=shadows"), null);
assert.equal(parseDevPreview("?preview=jumpscare"), null);
assert.equal(parseDevPreview("?preview=teeth"), null);
console.log(`500 turnos simulados · ${combinations.size} combinaciones · ${pizzas.size} pedidos comunes y ${pineapples.size} con piña`);

assert.deepEqual(readCampaign("complete"), { night: 6, complete: false });
assert.deepEqual(readCampaign("complete-6"), { night: 6, complete: true });
assert.deepEqual(readCampaign("5"), { night: 5, complete: false });
assert.deepEqual(readCampaign("6"), { night: 6, complete: false });
assert.equal(readCampaign("7").night, 1);
const saturday = createCustomerPicker();
for (let hour=0; hour<24; hour++) {
  assert.equal(witchingHour(4,hour), hour === 3);
  assert.equal(witchingHour(5,hour), hour >= 2 && hour < 5);
  assert.equal(witchingHour(6,hour), hour === 23 || hour < 6);
  if (hour >= 6 && hour < 22) continue;
  for (let i=0; i<100; i++) {
    const visit = saturday(hour,0,6);
    assert.ok(visit.anomaly);
    assert.equal(ruleAtService(visit,hour).correct, visit.correct);
    checkOrder(visit);
  }
}
console.log("Sábado · progreso, horas críticas y 800 visitas anómalas correctas");
