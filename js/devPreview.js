/** Vista local. Ejemplos: ?preview=no_shadow, ?preview=teeth&face=hood. */
import { CUSTOMERS, ANOMALIES, createOrderPicker, customerVisit } from "./rules.js";

const previewOrder = createOrderPicker();
export const DEV_MENU_URL = "?preview=dev";

export const PREVIEW_EVENTS = {
  normal: "Sin anomalía",
  no_shadow: "Sin sombra",
  red_eyes: "Ojos rojos",
  too_many_teeth: "Demasiados dientes",
  fake_manager: "Falso gerente",
  wrong_pineapple_early: "Piña antes de las 00:00",
  pineapple_after: "Piña después de las 00:00",
};

const aliases = new Map([
  ["teeth", "too_many_teeth"], ["smile", "too_many_teeth"],
  ["shadow", "no_shadow"], ["redeyes", "red_eyes"],
  ["manager", "fake_manager"], ["pineapple", "pineapple_after"],
  ["early_pineapple", "wrong_pineapple_early"],
]);

export function isDevHost(hostname = location.hostname) {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]"
  );
}

export function listPreviewCustomerIds(eventId) {
  const only = ANOMALIES.find(a => a.id === eventId)?.onlyCustomer;
  return only ? [only] : CUSTOMERS.map(c => c.id);
}

export function resolvePreviewCustomer(id, eventId = "normal") {
  const event = ANOMALIES.find(a => a.id === eventId);
  const person = CUSTOMERS.find(c => c.id === (event?.onlyCustomer ?? id));
  if (!person || (!event && eventId !== "normal")) return null;
  return customerVisit(person, event, previewOrder);
}

export function parseDevPreview(search = location.search) {
  if (!isDevHost()) return null;
  const q = new URLSearchParams(search);
  const read = key => (q.get(key) || "").trim().toLowerCase();
  let key = read("preview");
  if (!key) return null;
  if (key === "dev") return { kind: "dev" };
  if (["thursday", "friday", "velkhareth", "shadows"].includes(key)) return { kind: key };
  if (key === "ending" && read("night") === "5") return { kind: "ending", night: 5 };
  if (key === "postcredits") return { kind: "postcredits", full: read("full") === "1" };
  if (key === "pizza" || key === "pizzas") return { kind: "pizza" };
  if (key === "jumpscare" || key === "jumscare") return { kind: "jumpscare" };

  // Conservar enlaces antiguos como ?preview=customer&id=red_eyes.
  if (["customer", "entity", "1"].includes(key)) key = read("id") || "normal";
  const isFace = CUSTOMERS.some(c => c.id === key);
  const rule = read("anomaly") || (isFace ? "normal" : key);
  const eventId = aliases.get(rule) || rule;
  const faces = listPreviewCustomerIds(eventId);
  let id = read("face") || (isFace ? key : "");
  if (faces.length === 1) id = faces[0];
  if (!id) id = eventId === "normal" ? faces[0] : faces[Math.floor(Math.random() * faces.length)];
  if (!faces.includes(id) || !Object.hasOwn(PREVIEW_EVENTS, eventId)) return null;
  return { kind: "customer", id, eventId };
}
