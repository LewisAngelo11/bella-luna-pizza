import * as THREE from "three";
import { makeCustomerModel } from "./customerModels.js";
import { texCanvas } from "../texUtils.js";

// Una sola superficie sigue la mandíbula. La textura se filtra al alejarse
// para que las separaciones finas entre dientes no parpadeen.
function buildGrin(r) {
  const map = texCanvas((ctx, w, h) => {
    ctx.fillStyle = "#1a0b12";
    ctx.fillRect(0, 0, w, h);

    function row(count, upper) {
      const step = w * 0.86 / count;
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) * 2 / count - 1;
        const canine = Math.abs(Math.abs(t) - 0.44) < 0.065;
        const length = (upper ? 54 : 41) + 3 * Math.sin(i * 13.8) + (canine ? 6 : 0);
        const half = step * 0.47;
        const tip = half * (canine ? 0.34 : 0.74);
        ctx.save();
        ctx.translate(w * (0.5 + t * 0.43), upper ? 9 : h - 10);
        if (!upper) ctx.scale(1, -1);
        ctx.rotate(-0.08 * t + 0.035 * Math.sin(i * 4));
        const enamel = ctx.createLinearGradient(0, 0, 0, length);
        enamel.addColorStop(0, "#643434");
        enamel.addColorStop(0.32, upper ? "#d4b48e" : "#bd9679");
        enamel.addColorStop(0.78, upper ? "#fff5df" : "#ead4b2");
        enamel.addColorStop(1, "#c9b9a5");
        ctx.fillStyle = enamel;
        ctx.beginPath();
        ctx.moveTo(-half, 13);
        ctx.bezierCurveTo(-half, -3, half, -3, half, 13);
        ctx.quadraticCurveTo(half + 1, length - 5, tip, length - 2);
        ctx.quadraticCurveTo(0, length + 2, -tip, length - 2);
        ctx.quadraticCurveTo(-half - 1, length - 5, -half, 13);
        ctx.fill();
        ctx.restore();
      }
    }
    row(16, true);
    row(17, false);

    // La luz se pierde hacia las comisuras y bajo los labios.
    const shade = ctx.createLinearGradient(0, 0, w, 0);
    for (const x of [0, 1]) {
      shade.addColorStop(x, "#33151a");
      shade.addColorStop(x ? 0.93 : 0.07, "#1c0810cc");
      shade.addColorStop(x ? 0.72 : 0.28, "#1c081000");
    }
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#602e2c";
    ctx.fillRect(0, 0, w, 5);
    ctx.fillRect(0, h - 8, w, 8);
  }, 512, 128);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;

  const geometry = new THREE.PlaneGeometry(2, 1, 32, 4);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i);
    const edge = t * t;
    const center = -0.135 + 0.048 * edge + 0.025 * edge ** 3 + 0.003 * t;
    const y = center + p.getY(i) * 0.083 * (1 - edge) * (1 + 0.24 * edge);
    const z = 0.201 + 0.29 * (y + 0.13) - 0.069 * edge - 0.006 * edge ** 2;
    p.setXYZ(i, t * 0.152, y, z);
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, r.mat(0xffffff, { map, roughness: 0.56 }));
}

// La silueta es una pista jugable. Es independiente del nivel de calidad,
// la iluminación dinámica y la disponibilidad de mapas de sombras.
function buildShadow(r) {
  const map = texCanvas((ctx) => {
    ctx.fillStyle = "#06030a";
    ctx.shadowColor = "#06030a";
    ctx.shadowBlur = 13;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.quadraticCurveTo(15, 51, 95, 56);
    ctx.lineTo(95, 83);
    ctx.bezierCurveTo(53, 121, 67, 228, 128, 228);
    ctx.bezierCurveTo(189, 228, 204, 121, 161, 83);
    ctx.lineTo(161, 56);
    ctx.quadraticCurveTo(241, 51, 240, 0);
    ctx.fill();
  });
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const mat = new THREE.MeshBasicMaterial({
    map, transparent: true, opacity: 0.76, depthWrite: false, toneMapped: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.91, 0.76), mat);
  shadow.rotation.x = -Math.PI / 2;
  const shadows = r.customerShadow = new THREE.Group();
  shadows.position.set(0, 0.977, 1.28);
  shadows.add(shadow, shadow.clone());
  shadows.visible = false;
  r.root.add(shadows);
}

export function setupCustomer(r) {
  const group = r.customerGroup = new THREE.Group();
  group.position.set(0, 0, 2.25);
  group.visible = false;
  r.root.add(group);
  r.customerModels = new Map();
  r.visitors = [];
  // Mantener el rojo reconocible incluso bajo las lámparas cálidas del local.
  r.iris = new THREE.MeshStandardMaterial({ color: 0x15131a, toneMapped: false });
  r.teethGroup = buildGrin(r);
  buildShadow(r);
}

export function applyCustomer(r, c) {
  r.customer = c;
  r.customerGroup.clear();
  r.visitors.length = 0;
  r.customerGroup.visible = !!c;
  r.customerShadow.visible = !!c && c.traits?.shadow !== false;
  if (!c) return;

  // Sólo se monta el encuentro actual. Cada personaje se construye una vez.
  const pair = c.id === "couple";
  const ids = pair ? [c.id, "companion"] : [c.id];
  r.customerShadow.children[1].visible = pair;
  for (const [i, id] of ids.entries()) {
    if (!r.customerModels.has(id)) r.customerModels.set(id, makeCustomerModel(id, r.iris));
    const person = r.customerModels.get(id);
    const side = pair ? (i ? 1 : -1) : 0;
    person.root.position.set(side * 0.337, 0, i ? -0.135 : 0);
    person.root.rotation.y = -side * 0.17;
    r.customerGroup.add(person.root);
    r.visitors.push(person);
    const shadow = r.customerShadow.children[i];
    shadow.position.x = side * 0.285;
    shadow.scale.set(pair ? 0.68 : person.style.build, person.style.height / 1.73, 1);
  }

  const { redEyes, tooManyTeeth } = c.traits;
  r.iris.color.setHex(redEyes ? 0x660002 : 0x15131a);
  r.iris.emissive.setHex(redEyes ? 0xdd0000 : 0);
  const main = r.visitors[0];
  r.customerMouth = main.mouth;
  r.customerMouth.visible = !tooManyTeeth;
  if (main.smileHair) main.smileHair.visible = !!tooManyTeeth;
  r.teethGroup.visible = !!tooManyTeeth;
  if (tooManyTeeth) {
    // La sonrisa sigue a quien hace el pedido, incluida la mujer de la pareja.
    main.head.add(r.teethGroup);
    r.teethGroup.position.z = Math.max(0, main.style.jaw - 155) * 0.00032;
  }
}
