import { DRAWER_OPEN, DRAWER_RETURN, DRAWER_CLOSED } from "../../registerTiming.js";
import { COFFEE_SECONDS, sipDuration } from "../../coffee.js";
import * as THREE from "three";
import { seeded, softDisc, texCanvas } from "../texUtils.js";
import { grain } from "../weather.js";

const toppings = {
  pepperoni: [11, "#8f2619"], cheese: [24, "#fff0a1"], mozzarella: [9, "#fff3cf"],
  ham: [13, "#e78873"], bacon: [13, "#a84d38"], pineapple: [11, "#ffd242"],
  mushroom: [13, "#c7a783"], olive: [14, "#302321"], basil: [9, "#3b712b"],
  spinach: [12, "#285329"], ricotta: [10, "#fff6df"], tomato: [10, "#bd3221"],
  onion: [12, "#c180ae"], sausage: [14, "#895235"], chili: [9, "#c63828"],
  jalapeno: [12, "#467828"],
};

function paintPizza(ctx, recipe) {
  const random = seeded(33);
  const pineapple = [];
  function spot(x,y,r,color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }
  const calzone = recipe === "calzone";
  ctx.fillStyle = "#813815";
  ctx.fillRect(0,0,256,256);
  spot(128,128,124,"#df8130");
  spot(128,128,115,"#efa449");
  if (!calzone) {
    spot(128,128,110,"#962611");
    if (!recipe.includes("sauce")) spot(128,128,105,"#ffc967");
  }
  for (let i=0; i<1550; i++) {
    const a = random()*Math.PI*2, r = Math.sqrt(random())*123;
    spot(128+r*Math.cos(a),128+r*Math.sin(a),1+random()**3*5,i%3 ? "#82350e50" : "#fff7b282");
  }
  const halves = recipe.split("|");
  halves.forEach((half, index) => {
    ctx.save();
    if (halves.length === 2) {
      ctx.beginPath();
      ctx.rect(index*128, 0, 128, 256);
      ctx.clip();
    }
    const ingredients = half.split(" ").sort((a,b) => (a === "pineapple") - (b === "pineapple"));
    for (const ingredient of ingredients) {
      const topping = toppings[ingredient];
      if (!topping) continue;
      const [count, color] = topping;
      for (let i=0; i<count; i++) {
        const angle = (i + random()*.8)*2.4;
        const radius = 91*Math.sqrt((i + .35)/count);
        ctx.save();
        const x = radius*Math.cos(angle), z = radius*Math.sin(angle);
        const rotation = random()*Math.PI*2;
        ctx.translate(128+x,128+z);
        ctx.rotate(rotation);
        ctx.fillStyle = color;
        if (ingredient === "pineapple") {
          if (halves.length === 1 || (index === 0 ? x < -7 : x > 7)) {
            pineapple.push({ x, z, rotation });
          }
          // Caras iluminadas, centro amarillo y borde tostado.
          ctx.fillStyle = "#a45314";
          ctx.fillRect(-9,-5,20,15);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(-10,-7); ctx.lineTo(7,-9); ctx.lineTo(11,2);
          ctx.lineTo(6,7); ctx.lineTo(-8,6); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#fff5a0";
          ctx.fillRect(-8,-6,13,3);
          ctx.fillStyle = "#efa324";
          ctx.fillRect(-6,3,13,3);
        } else if (ingredient === "pepperoni" || ingredient === "tomato") {
          spot(1,2,13,"#672712");
          spot(0,0,12,color);
          for (let j=0; j<9; j++) spot(random()*13-6,random()*13-6,1.25,"#f5a165a0");
        } else if (ingredient === "olive" || ingredient === "jalapeno" || ingredient === "onion") {
          ctx.strokeStyle = color;
          ctx.lineWidth = ingredient === "onion" ? 2.5 : 4;
          ctx.beginPath();
          ctx.ellipse(0,0,8,5,0,0,Math.PI*(ingredient === "onion" ? 1.5 : 2));
          ctx.stroke();
        } else if (ingredient === "mushroom") {
          ctx.fillStyle = "#f2d5a5";
          ctx.fillRect(-3,0,6,8);
          ctx.fillStyle = color;
          ctx.beginPath(); ctx.ellipse(0,0,10,7,0,Math.PI,Math.PI*2); ctx.fill();
          ctx.fillStyle = "#805f43"; ctx.fillRect(-8,-1,16,2);
        } else if (["mozzarella","ricotta","cheese","sausage"].includes(ingredient)) {
          spot(1,2,9,"#a65a29");
          spot(0,0,8,color);
        } else {
          ctx.beginPath();
          ctx.ellipse(0,0,10,4,0,0,Math.PI*2); ctx.fill();
          ctx.fillStyle = ingredient === "basil" || ingredient === "spinach" ? "#82a448" : "#ffbe83";
          ctx.fillRect(-7,0,14,1.5);
        }
        ctx.restore();
      }
    }
    ctx.restore();
  });
  grain(ctx,256,256,18);
  return pineapple;
}

export function dressPizza(mesh, recipe) {
  if (mesh.userData.recipe === recipe) return;
  const map = mesh.material.map;
  const chunks = paintPizza(map.image.getContext("2d"), recipe);
  const pineapple = mesh.children[0];
  pineapple.count = chunks.length;
  pineapple.visible = chunks.length > 0;
  const piece = new THREE.Object3D();
  chunks.forEach(({ x, z, rotation }, index) => {
    piece.position.set(x*.64/256, .051, z*.64/256);
    piece.rotation.set(.08, -rotation, .14);
    piece.updateMatrix();
    pineapple.setMatrixAt(index, piece.matrix);
  });
  pineapple.instanceMatrix.needsUpdate = true;
  if (chunks.length) pineapple.computeBoundingSphere();
  map.needsUpdate = true;
  mesh.userData.recipe = recipe;
  mesh.geometry = recipe === "calzone" ? calzoneShape : pizzaShape;
}

function doughShape(folded) {
  const profile = folded
    ? [[0,0],[.309,0],[.318,.014],[.301,.027],[.28,.021],[.245,.046],[.18,.072],[.10,.086],[0,.092]]
    : [[0,0],[.312,0],[.318,.038],[.297,.057],[.272,.04],[.263,.043],[0,.043]];
  const shape = new THREE.LatheGeometry(profile.map(([x,y]) => new THREE.Vector2(x,y)),48);
  const { position, uv } = shape.attributes;
  for (let i=0; i<position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    uv.setXY(i,.5+x/.64,.5+z/.64);
    if (folded) {
      // Aplana el lado del doblez y centra la parte abombada entre ambos bordes.
      const radius = profile[i % profile.length][0];
      position.setZ(i, Math.max(z, 0) + .45*(.318-radius) - .143);
    }
    if (y > 0) position.setY(i,y+.005*Math.sin(x*69)*Math.cos(z*52));
  }
  shape.computeVertexNormals();
  return shape;
}

const pizzaShape = doughShape(false);
const calzoneShape = doughShape(true);

function bakedPizza() {
  const map = texCanvas(ctx => paintPizza(ctx, "mozzarella"));
  const pizza = new THREE.Mesh(pizzaShape, new THREE.MeshStandardMaterial({ map, roughness: .56 }));
  const pineapple = new THREE.InstancedMesh(new THREE.BoxGeometry(.037,.018,.023),
    new THREE.MeshStandardMaterial({ color: 0xffcf42, emissive: 0x362400, roughness: .65 }), 24);
  pineapple.visible = false;
  pizza.add(pineapple);
  return pizza;
}

// Tres columnas de vapor en una sola malla, con partículas reutilizables.
function pizzaSteam() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(36 * 3), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(36 * 3), 3));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .25, 0), .45);
  const steam = new THREE.Points(geometry, new THREE.PointsMaterial({
    map: softDisc(), size: .124, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, vertexColors: true, toneMapped: false,
  }));
  steam.visible = false;
  return steam;
}

export function buildCounter(r) {
  const { metal, metalDark, ceramic, wood, woodDark } = r.mats;
  r.box(8.2, 0.85, 0.85, woodDark, 0, 0.42, 1.15);
  r.box(8.4, 0.1, 1.1, wood, 0, 0.9, 1.1);
  r.box(8.4, 0.03, 1.11, metal, 0, 0.96, 1.1);

  for (let i = -3; i <= 3; i++) {
    r.box(0.95, 0.62, 0.05, wood, i * 1.1, 0.4, 0.7);
    r.box(0.88, 0.04, 0.06, metalDark, i * 1.1, 0.72, 0.68);
  }

  // La caja ocupa el espacio de la antigua tabla, fuera de la vista del congelador.
  const register = new THREE.Group();
  register.position.set(.63, .975, 1.24);
  r.root.add(register);
  r.box(.5, .29, .37, metalDark, 0, .145, 0, register);
  r.box(.46, .055, .13, metal, 0, .313, .11, register);
  const lcd = texCanvas(() => {}, 256, 64);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.4,.105),
    new THREE.MeshBasicMaterial({ map: lcd, toneMapped: false }));
  screen.position.set(0,.218,.187);
  register.add(screen);
  r.setRegisterPrice = price => {
    if (price === r.registerPrice) return;
    r.registerPrice = price;
    const ctx = lcd.image.getContext("2d");
    ctx.fillStyle = "#08231b";
    ctx.fillRect(0,0,256,64);
    ctx.fillStyle = "#94ffac";
    ctx.font = "bold 54px monospace";
    ctx.textAlign = "right";
    ctx.fillText("$" + price.toFixed(2), 246, 51);
    lcd.needsUpdate = true;
    r.quality.dirty = true;
  };
  r.setRegisterPrice(0);
  for (let i = 0; i < 4; i++) r.box(.075, .035, .035, metal, (i-1.5)*.1, .139, .19, register);

  const drawer = r.registerDrawer = new THREE.Group();
  register.add(drawer);
  r.box(.478,.102,.024,metal,0,.059,.198,drawer);
  r.box(.162,.025,.035,metalDark,0,.065,.225,drawer);
  const tray = r.registerTray = new THREE.Group();
  drawer.add(tray);
  r.box(.454,.016,.31,metalDark,0,.019,.033,tray);
  for (let i=0; i<=4; i++) {
    r.box(.009,.074,.31,metalDark,(i-2)*.112,.06,.033,tray);
    if (i<4) {
      const x = (i-1.5)*.112;
      r.box(.092,.018+i*.007,.19,r.mat(0x91aa80),x,.04,.07,tray);
      r.box(.096,.012,.042,ceramic,x,.055+i*.0035,.07,tray);
    }
  }
  tray.visible = false;
  r.box(0.28, 0.1, 0.22, metalDark, -3.55, 1.01, 0.95);
  r.box(0.22, 0.08, 0.08, metalDark, -3.55, 1.12, 0.95);

  // Dejar libre el centro para leer la sombra en todas las plantillas.
  const disc = new THREE.CylinderGeometry(1, 1, 1, 20);
  function cylinder(mat, x, y, z, radius, height, parent = r.root) {
    const obj = new THREE.Mesh(disc, mat);
    obj.scale.set(radius, height, radius);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  r.pizzaBoard = cylinder(wood, -0.48, 0.993, 1.21, 0.354, 0.034);
  r.pizzaBoard.visible = false;
  const pizza = bakedPizza();
  pizza.position.copy(r.pizzaBoard.position);
  pizza.position.y += r.pizzaBoard.scale.y / 2;
  r.root.add(pizza);
  pizza.visible = false;
  r.counterPizza = r.markInteractable(pizza, "pizza");
  r.pizzaSteam = pizzaSteam();
  r.pizzaSteam.position.copy(pizza.position);
  r.root.add(r.pizzaSteam);
  for (const [x, material] of [[-1.02, ceramic], [-1.16, woodDark]]) {
    cylinder(material, x, 1.045, 1, 0.043, 0.14);
    cylinder(metal, x, 1.125, 1, 0.045, 0.025);
  }

  // La cara de la máquina apunta al jugador, incluido el piloto de recarga.
  const machine = new THREE.Group();
  machine.position.set(1.46, 0.975, 1.36);
  machine.rotation.y = -0.62;
  r.root.add(machine);
  const red = r.mat(0x952a23, { roughness: 0.36 });
  r.box(0.43, 0.48, 0.24, red, 0, 0.24, -0.065, machine);
  r.box(0.42, 0.28, 0.035, metal, 0, 0.185, 0.058, machine);
  r.box(0.44, 0.137, 0.42, red, 0, 0.429, 0, machine);
  r.box(0.44, 0.024, 0.42, metal, 0, 0.507, 0, machine);
  r.box(0.43, 0.041, 0.42, metalDark, 0, 0.021, 0, machine);
  cylinder(metalDark, 0, 0.312, 0.15, 0.052, 0.105, machine);
  const cup = new THREE.Group();
  machine.add(cup);
  cup.position.set(0, .042, .15);
  const glass = r.mat(0xc4ecff, { opacity: .23, roughness: .18 });
  glass.depthWrite = false;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(.072,.072,.128,28,1,true), glass);
  wall.position.y = .068;
  cup.add(wall);
  cylinder(ceramic, 0, .005, 0, .072, .01, cup);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.069,.004,6,28), ceramic);
  rim.rotation.x = Math.PI/2;
  rim.position.y = .132;
  cup.add(rim);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.035,.009,8,18), ceramic);
  handle.position.set(.082,.067,0);
  cup.add(handle);
  const brew = r.mat(0x57230c, { roughness: .26, emissive: 0x210900 });
  const liquid = cylinder(brew,0,.065,0,.066,.11,cup);
  const foam = cylinder(r.mat(0xce8b43),0,.12,0,.066,.004,cup);
  const stream = cylinder(brew,0,.2,.15,.006,.1,machine);
  stream.visible = false;
  r.coffeeReadyLight = r.box(.048,.048,.012,
    new THREE.MeshBasicMaterial({ color: 0x47ff73, toneMapped: false }), -.17,.43,.216,machine);
  r.coffee = { cup, liquid, foam, stream, home: cup.position.clone(),
    target: new THREE.Vector3(), rotation: new THREE.Quaternion(), remaining: 0 };
  r.makeLabel("CAFETERA", 0.034, 0.429, 0.215, 0.084, 0xffdda1, machine);
  // Un único volumen para seleccionar también la taza y la bandeja.
  const hit = r.box(0.445, 0.52, 0.45, metalDark, 0, 0.26, 0, machine);
  hit.visible = false;
  r.markInteractable(hit, "coffee");
}


const ease = THREE.MathUtils.smoothstep;

export function updateRegister(r) {
  if (!r.paymentClock) return;
  const t = r.paymentClock();
  const slide = t < DRAWER_OPEN ? 1 - (1 - t / DRAWER_OPEN) ** 3
    : 1 - ease(t, DRAWER_RETURN, DRAWER_CLOSED);
  r.registerDrawer.position.z = .215 * slide;
  r.registerTray.visible = slide > 0;
  if (t >= DRAWER_CLOSED) r.paymentClock = null;
}

export function updateCoffee(r, remaining, duration = COFFEE_SECONDS) {
  const c = r.coffee;
  if (!remaining && !c.remaining) return;
  c.remaining = remaining;
  const { cup, liquid, foam, stream, target, rotation, home } = c;
  const t = duration - remaining;
  const drinking = t < sipDuration;
  r.coffeeReadyLight.material.color.setHex(remaining > 0 ? 0xff3026 : 0x47ff73);
  cup.position.copy(home);
  cup.quaternion.identity();
  if (drinking) {
    // Sacar la taza de la bandeja antes de elevarla hacia la cámara.
    const reach = Math.min(t, sipDuration - t);
    const lift = ease(reach,.17,.81);
    const tilt = ease(t,.74,1.39) * (1-ease(t,1.44,1.83));
    cup.position.z += .22 * ease(reach,0,.22);
    target.set(.014, -.204 + .067*tilt, -.33 + .115*tilt);
    r.camera.localToWorld(target);
    cup.parent.worldToLocal(target);
    cup.position.lerp(target,lift);
    cup.position.y += .075 * Math.sin(Math.PI*lift);
    cup.parent.getWorldQuaternion(rotation).invert().multiply(r.camera.quaternion);
    cup.quaternion.slerp(rotation,lift);
    cup.rotateX(.94*tilt);
  }
  const fill = drinking ? 1-ease(t,.76,1.43) : (t-sipDuration)/(duration-sipDuration);
  liquid.visible = foam.visible = fill > .001;
  liquid.scale.y = .11*fill;
  liquid.position.y = .01 + liquid.scale.y/2;
  foam.position.y = .01 + liquid.scale.y;
  stream.visible = !drinking && remaining > 0;
  if (stream.visible) {
    stream.scale.x = stream.scale.z = .0055 + .001*Math.sin(t*27);
    stream.scale.y = (.26-foam.position.y)*ease(t,sipDuration,sipDuration+.18);
    stream.position.y = .26-stream.scale.y/2;
  }
}
