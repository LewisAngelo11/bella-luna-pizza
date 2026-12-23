import * as THREE from "three";
import { figurePart } from "../figure.js";
import { sculptFace } from "./portrait.js";
import { seeded } from "../texUtils.js";

const sides = [-1, 1];
const ivory = 0xece1cd;
const ink = 0x18161e;

// Las proporciones de la cabeza y del torso son independientes. El gesto de
// la boca y la inclinación de las cejas se definen en reposo.
const looks = {
  nurse: {
    skin: 0xbd876c, hair: 0x30202a, coat: 0xbb7635, trim: 0x427476,
    height: 1.69, build: 0.93, width: 0.94, length: 1.03, jaw: 141,
    eyes: 73, opening: 18, brow: -0.15, nose: 34, mouth: 60, smile: -6, tilt: 0.055,
  },
  courier: {
    skin: 0x925a42, hair: 0x211718, coat: 0xaa322e, trim: 0x342d33,
    height: 1.77, build: 1.08, width: 1.06, length: 0.96, jaw: 177,
    eyes: 82, opening: 21, brow: 0.15, nose: 47, mouth: 73, smile: 4, tilt: -0.065,
  },
  headphones: {
    skin: 0x92513b, hair: 0x231821, coat: 0x627453, trim: 0x92a171,
    height: 1.71, build: 0.84, width: 0.93, length: 0.97, jaw: 132,
    eyes: 79, opening: 24, brow: 0.03, nose: 41, mouth: 57, smile: -3, tilt: -0.045,
  },
  couple: {
    skin: 0xd7a68a, hair: 0xc4bac0, coat: 0x43506b, trim: 0x995e8e,
    height: 1.60, build: 0.86, width: 0.95, length: 0.92, jaw: 160,
    eyes: 78, opening: 16, brow: -0.11, nose: 34, mouth: 54, smile: 10, tilt: -0.075,
  },
  companion: {
    skin: 0xbc866d, hair: 0xd8d4c8, coat: 0x76503d, trim: 0xc3aa87,
    height: 1.73, build: 0.96, width: 0.9, length: 1.04, jaw: 149,
    eyes: 70, opening: 16, brow: -0.14, nose: 45, mouth: 64, smile: 1, tilt: 0.16,
  },
  suit: {
    skin: 0xc4aaa0, hair: 0x18161b, coat: 0x24232e, trim: 0x45434c,
    height: 1.89, build: 0.98, width: 0.85, length: 1.15, jaw: 136,
    eyes: 70, opening: 17, brow: 0.22, nose: 29, mouth: 70, smile: -9, tilt: 0,
  },
  braids: {
    skin: 0xe5ad89, hair: 0x9e4324, coat: 0x42647a, trim: 0x34826c,
    height: 1.66, build: 0.89, width: 0.98, length: 0.93, jaw: 144,
    eyes: 84, opening: 26, brow: -0.04, nose: 30, mouth: 71, smile: 16, tilt: 0.1,
  },
  hood: {
    skin: 0x766062, hair: 0x181721, coat: 0x302f43, trim: 0x4d506a,
    height: 1.8, build: 1.03, width: 0.92, length: 1.08, jaw: 157,
    eyes: 81, opening: 20, brow: 0.23, nose: 37, mouth: 63, smile: -8, tilt: -0.12,
  },
  apron: {
    skin: 0xaf7051, hair: 0x312126, coat: 0xccc1a6, trim: 0x536658,
    height: 1.7, build: 1.2, width: 1.13, length: 0.98, jaw: 183,
    eyes: 80, opening: 17, brow: 0.18, nose: 49, mouth: 69, smile: -11, tilt: -0.03,
  },
  pearls: {
    skin: 0xd4a18d, hair: 0x613338, coat: 0x4e293f, trim: 0x8a4559,
    height: 1.68, build: 1, width: 1.02, length: 1, jaw: 155,
    eyes: 77, opening: 26, brow: -0.14, nose: 32, mouth: 66, smile: 12, tilt: 0.09,
  },
  tourist: {
    skin: 0xd89b70, hair: 0xb27a47, coat: 0x338488, trim: 0xcf9940,
    height: 1.75, build: 1.04, width: 1, length: 1.07, jaw: 166,
    eyes: 74, opening: 20, brow: -0.18, nose: 39, mouth: 68, smile: 7, tilt: -0.08,
  },
};

function glasses(face, spacing, round) {
  const color = round ? 0x775438 : 0x252533;
  for (const s of sides) {
    const x = s * spacing;
    const frame = [];
    for (let i = 0; i <= 20; i++) {
      const a = i * Math.PI / 10;
      const curve = n => round ? n : Math.sign(n) * Math.sqrt(Math.abs(n));
      frame.push([x + 62 * curve(Math.cos(a)), 13 + (round ? 55 : 42) * curve(Math.sin(a)), 239]);
    }
    face.cord(color, round ? 5 : 8, frame);
    face.cord(color, 5, [[x + s * 60, 25, 239], [s * 181, 29, 144], [s * 206, 28, 22]]);
  }
  face.oval(color, 0, 21, 240, 24, 6, 6);
}

function facialHair(face, id, hair, grinning = false) {
  const { oval, cord } = face;
  for (const s of sides) {
    if (id === "courier") {
      cord(hair, 21, [[s * 172, 8, 72], [s * 158, -105, 124], [s * 97, -180, 159], [0, -207, 177]]);
      oval(hair, s * 44, grinning ? -78 : -92, 207, 55, 12, 14, s * (grinning ? 0.13 : -0.2));
    } else if (id === "apron" && grinning) {
      // El bigote se arquea por encima de las comisuras.
      oval(hair, s * 51, -74, 207, 60, 16, 22, s * 0.14);
      cord(hair, 9, [[s * 68, -74, 208], [s * 113, -60, 185], [s * 130, -42, 166]]);
    } else if (id === "apron" || id === "companion") {
      oval(hair, s * 51, -105, 207, 63, 29, 25, -s * 0.29);
      if (id === "apron") {
        cord(hair, 11, [[s * 72, -113, 211], [s * 117, -119, 191], [s * 132, -98, 167]]);
      }
    }
  }
  if (id === "courier") oval(hair, 0, grinning ? -205 : -182, 176, 99, grinning ? 26 : 47, 31);
}

function makeFace(id, style, irisMaterial, material) {
  const { hair, eyes } = style;
  const face = figurePart(), pupils = figurePart(), lips = figurePart();
  sculptFace(face, pupils, lips, id, style);
  facialHair(lips, id, hair);
  if (id === "couple" || id === "tourist") glasses(face, eyes, id === "couple");
  headwear(face, id, style);

  const head = new THREE.Group();
  const mouthMesh = lips.mesh(material, id === "courier");
  head.add(face.mesh(material), pupils.mesh(irisMaterial), mouthMesh);
  let smileHair;
  if (id === "courier" || id === "apron") {
    const beard = figurePart();
    facialHair(beard, id, hair, true);
    smileHair = beard.mesh(material, id === "courier");
    smileHair.visible = false;
    head.add(smileHair);
  }
  head.scale.set(style.width, style.length, 1);
  return { head, mouth: mouthMesh, smileHair };
}

// Mechones en cintas como los del espectro, con la curva y los reflejos
// ya pintados en la malla de la cabeza. No necesitan otra capa transparente.
function fringe(face, id, hair) {
  const random = seeded(285 + hair);
  const part = id === "suit" ? -81 : id === "nurse" ? 62 : 34;
  const root = new THREE.Color(hair);
  const strand = new THREE.Color();
  for (const s of sides) {
    for (let i=0; i<14; i++) {
      const layer = random();
      const loose = i >= 10;
      const width = loose ? 2+random()*2 : 5+random()*9;
      const tip = loose ? 23+random()*100 : 111+layer*53;
      const wave = random()*13;
      const curve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(part+wave,224+layer*38,174),
        new THREE.Vector3(part+s*42,123+layer*119,282),
        new THREE.Vector3(s*148,141+layer*52,236),
        new THREE.Vector3(s*(167+wave),tip,loose ? 161 : 115),
      );
      const line = curve.getPoints(9);
      face.surface(2,9,(u,v) => {
        const k = Math.round((1-v)*9), p = line[k];
        const offset = (2*u-1)*width*(.1+v);
        strand.copy(root).multiplyScalar((.61+.66*layer)*(u === .5 ? 1.16 : .8));
        return [p.x+offset,p.y+s*offset*.62,p.z+(u === .5 ? 3 : 0),strand];
      });
    }
  }
}

function headwear(face, id, { hair, coat, trim }) {
  const { oval, block, cord } = face;
  if (id === "hood") {
    oval(coat, 0, 24, -80, 276, 325, 278);
    oval(ink, 0, 19, 28, 240, 277, 152);
    cord(coat, 61, [[-153,-213,64], [-216,8,81], [-150,197,133], [0,244,139],
      [150,197,133], [216,8,81], [153,-213,64]]);
    cord(trim, 12, [[-184,-141,147], [-190,61,178], [-112,157,211], [0,179,224],
      [112,157,211], [190,61,178], [184,-141,147]]);
    oval(coat, 0, 187, 142, 202, 87, 111);
    oval(ink, 0, 117, 181, 175, 45, 58);
    oval(ink, 0, -268, 138, 213, 76, 123, -0.09);
    oval(trim, 0, -270, 218, 178, 22, 50, -0.16);
    return;
  }
  if (id === "companion" || id === "apron") {
    for (const s of sides) oval(hair, s * 178, 90, -7, 41, 112, 126, s * 0.14);
    if (id === "companion") {
      for (let i = 0; i < 3; i++) {
        cord(hair, 5, [[-167,144,94], [-90,225 + 5*i,110], [42,247,63 - 18*i], [147,180,83]]);
      }
    } else {
      block(0xf0b640, 211, 53, 43, 14, 176, 16, -0.16);
    }
    return;
  }

  // La nuca ya tiene el pelo pintado. Bajo una gorra solo asoman las patillas.
  const covered = ["courier", "braids", "tourist"].includes(id);
  if (!covered) oval(hair, 0, 136, -43, 221, 153, 225);
  for (const s of sides) oval(hair, s * 183, covered ? 55 : 90, 32, 34, covered ? 65 : 104, 83);
  if (["nurse", "suit", "couple", "pearls"].includes(id)) fringe(face,id,hair);
  switch (id) {
    case "nurse":
      oval(hair, -59, 280, -42, 114, 100, 114);
      oval(trim, -58, 248, -27, 116, 19, 103);
      oval(hair, -74, 184, 123, 157, 74, 103, 0.45);
      oval(hair, 132, 169, 113, 94, 63, 91, -0.6);
      cord(hair, 13, [[-120,180,168], [-157,80,150], [-138,21,167], [-155,-57,131]]);
      break;
    case "braids":
    case "courier": {
      const isCourier = id === "courier";
      const cap = isCourier ? coat : trim;
      const slant = isCourier ? -0.13 : 0.045;
      if (!isCourier) {
        for (const s of sides) {
          for (let i = 0; i < 7; i++) {
            oval(hair, s * (174 + 7 * (i % 2)), 62 - 63 * i, 90 + 14 * i, 60 - 3*i, 54, 53, s * (i % 2 ? 0.42 : -0.42));
          }
          oval(trim, s * 185, -271, 174, 42, 15, 45);
        }
      }
      // La banda abraza la nuca y sigue el ángulo de la visera.
      face.surface(24, 1, (u,v) => {
        const a = u * 2 * Math.PI;
        const radius = .62 + .38*v;
        const x = 240*Math.sin(a)*radius;
        return [x, 132+x*slant-14*(1-v), (260*Math.cos(a)-17)*radius, cap];
      });
      face.surface(24, 9, (u,v) => {
        const a = u * 2 * Math.PI;
        const t = Math.max(0,(v-.22)/.78)*Math.PI/2;
        const x = 240*Math.sin(a)*Math.cos(t);
        const y = 132 + Math.min(1,v/.22)*42 + 150*Math.sin(t);
        const z = (Math.cos(a)*260 - 17)*Math.cos(t);
        return [x,y+x*slant,z,cap];
      });
      oval(cap, 0, 139, 188, 233, 24, 168, slant, 0.05);
      oval(cap, 0, 320, 0, 23, 13, 23);
      oval(ivory, 0, 212, 232, 45, 46, 9);
      if (isCourier) block(coat, 0, 212, 242, 20, 53, 5, -0.42);
      else oval(cap, 12, 225, 242, 33, 34, 6);
      break;
    }
    case "headphones":
      for (let i = -4; i <= 4; i++) {
        oval(hair, i * 46, 159 - i*i*2 + 19*Math.sin(i*4), 158 - 6*i*i, 56, 64, 66);
        oval(hair, i * 43, 241 - i*i*4, 95, 62, 58 + 8*Math.cos(i*5), 69);
      }
      oval(hair, 0, 195, -15, 198, 118, 176);
      cord(0x343547, 18, [[-245,5,0], [-234,190,0], [-149,292,0], [0,323,0],
        [149,292,0], [234,190,0], [245,5,0]]);
      for (const s of sides) {
        oval(ink, s*211, -9, 18, 56, 102, 93);
        oval(0x5886a9, s*248, -8, 20, 48, 84, 93);
        block(0xbedaeb, s*250, -5, 109, 15, 89, 10);
      }
      break;
    case "couple":
    case "pearls":
      for (let i = -3; i <= 3; i++) {
        oval(hair, i * 54, 226 - i*i*9, 74, 87, 97 - 3*i*i, 127);
      }
      for (const s of sides) {
        for (let i = 0; i < 4; i++) {
          oval(hair, s * (186 + 14*Math.sin(i*3)), 101 - i*77, 3, 73, 73, 140);
        }
        oval(ivory, s*198, -81, 127, 19, 22, 18);
      }
      oval(hair, -63, 172, 158, 131, 61, 83, 0.42);
      oval(hair, 112, 167, 151, 93, 58, 70, -0.65);
      if (id === "pearls") {
        oval(0x1d1017, 109, -62, 182, 6, 6, 6);
        for (const s of sides) oval(ink, s * 116, 44, 183, 39, 6, 12, s * 0.23);
      }
      break;
    case "suit":
      oval(hair, 42, 211, 106, 173, 71, 122, -0.17);
      oval(hair, -137, 170, 99, 89, 69, 95, 0.46);
      for (const s of sides) oval(0x999298, s*187, 82, 92, 21, 79, 33, s*0.15);
      break;
    case "tourist":
      oval(trim, 0, 201, -15, 229, 155, 255);
      oval(0x634132, 0, 183, 0, 235, 54, 244);
      oval(trim, 0, 144, 25, 312, 35, 314, -0.045);
      break;
  }
}

function makeBody(id, { skin, coat, trim, build, height }, material, walking, person) {
  const body = figurePart();
  const { profile, oval, block, cord } = body;
  const softTaper = ["nurse", "couple", "braids", "pearls"].includes(id);
  profile(coat, [
    [650, 0, 0], [650, softTaper ? 256 : 222, 154],
    [930, softTaper ? 235 : 204, 158],
    [1180, softTaper ? 264 : 270, 180],
    [1360, softTaper ? 291 : 316, 160],
    [1430, 246, 130], [1480, 105, 120], [1490, 0, 0],
  ]);
  oval(skin, 0, 1510, 0, 96, 150, 95);
  oval(trim, 0, 1437, 55, 164, 56, 98);
  for (const s of sides) {
    if (walking === "garlic") oval(coat, s*315, 1220, 0, 89, 210, 127, s*.05);
    if (!walking) block(ink, s * 102, 360, 0, 144, 720, 148);
  }

  function lapels(shirt, collar) {
    body.surface(4,4,(u,v) => [
      (u*2-1)*(17+91*v),1170+v*261,184-8*v,shirt,
    ]);
    for (const s of sides) {
      body.surface(4,6,(u,v) => {
        const edge = s > 0 ? u : 1-u;
        const width = v > .75 ? 76 : 19 + 137*v;
        return [s*(16+76*v+edge*width),1167+268*v-39*edge,
          193+18*Math.sin(u*Math.PI)-edge*22,collar];
      });
      body.surface(4,2,(u,v) => {
        const edge = s > 0 ? u : 1-u;
        return [s*(77+edge*(128-55*v)),1341+98*v+37*edge*(1-v),
          211-31*edge-17*v,coat];
      });
    }
    for (let i = 0; i < 3; i++) oval(0xa88456, 0, 1180 - i*90, 179, 13, 13, 9);
  }

  switch (id) {
    case "nurse":
      lapels(trim, 0x76452c);
      block(0x9fb2b3, 166, 1269, 192, 17, 57, 7);
      block(ivory, 166, 1197, 197, 101, 118, 9, -0.06);
      block(trim, 166, 1159, 204, 97, 21, 5, -0.06);
      block(0xa33739, 166, 1210, 205, 18, 56, 4);
      block(0xa33739, 166, 1210, 205, 56, 18, 4);
      break;
    case "courier":
      for (const s of sides) {
        block(0xdde5d6, 148*s, 1250, 168, 283, 43, 23, s*0.14);
        block(0xdde5d6, 318*s, 1273, 76, 115, 43, 78, s*0.09);
        block(trim, s*129, 1399, 117, 96, 182, 67, s*0.42);
      }
      block(trim, 0, 1210, 181, 16, 439, 8);
      block(ivory, 0, 1354, 189, 16, 43, 13);
      break;
    case "headphones":
    case "hood":
      for (const s of sides) {
        oval(coat, s*122, 1433, 43, 189, 87, 135, s*0.35);
        cord(id === "headphones" ? ivory : trim, 8,
          [[s*93,1420,161], [s*95,1350,177], [s*87,1284,183], [s*98,1214,188]]);
      }
      if (id === "headphones") {
        cord(ink, 5, [[-234,1660,38], [-230,1438,178], [-137,1111,205], [49,1021,196]]);
        block(trim, 0, 1106, 164, 330, 109, 39);
      }
      break;
    case "couple":
      oval(trim, 0, 1446, 57, 258, 81, 165, -0.16);
      block(trim, -132, 1258, 182, 127, 330, 34, -0.1);
      for (let i = 0; i < 3; i++) block(0xca96ac, -142, 1134 + i*27, 202, 124, 12, 7, -0.1);
      break;
    case "companion":
      lapels(ivory, trim);
      for (let i = 0; i < 3; i++) oval(coat, 0, 1382 - i*69, 180, 10, 10, 8);
      break;
    case "suit":
      lapels(ivory, trim);
      block(0x802236, 0, 1322, 190, 44, 218, 18);
      block(0x802236, 0, 1418, 190, 59, 59, 20, Math.PI/4);
      block(ivory, 211, 1289, 152, 79, 26, 16, 0.15);
      break;
    case "braids":
      lapels(ivory, 0x6f91a6);
      for (const s of sides) {
        block(0x32485f, s*197, 1192, 154, 117, 90, 29);
        oval(0xdbab61, s*197, 1213, 170, 11, 11, 8);
      }
      break;
    case "apron":
      for (const s of sides) block(trim, 132*s, 1384, 150, 51, 188, 52, s*0.22);
      block(trim, 0, 1107, 161, 385, 463, 55);
      block(0x354840, 0, 1102, 193, 249, 145, 12);
      for (const [x,y,size] of [[-95,1263,27], [-68,1243,19], [-46,1276,8], [83,1133,17], [116,1091,9]]) {
        oval(0x923a24, x, y, 200, size, size*1.35, 4, 0.29);
      }
      break;
    case "pearls":
      oval(trim, 0, 1442, 81, 236, 76, 90);
      for (let i = -8; i <= 8; i++) {
        oval(ivory, i*22, 1317 + i*i*1.75, 189 - i*i*0.96, 13, 13, 13);
      }
      break;
    case "tourist":
      for (const s of sides) {
        block(0x554135, s*220, 1245, 134, 69, 373, 59, -s*0.1);
        block(0xc5ad84, s*223, 1286, 168, 65, 41, 12);
      }
      break;
  }
  const scale = new THREE.Vector3(.001*build, .001*height/1.73, .001);
  if (!walking) {
    for (const { upper, forearm } of person.limbs) {
      body.bake(upper, scale);
      body.bake(forearm, scale);
    }
    if (person.map) body.bake(person.map, scale);
    person.limbs = null;
    person.map = null;
  }
  const torso = body.mesh(material);
  torso.scale.copy(scale);
  return torso;
}

function makeMap(material) {
  const { block, oval, mesh } = figurePart();
  for (let i = -1; i <= 1; i++) {
    const x = 111*i;
    block(i === 0 ? 0xe2ca94 : ivory, x, 0, 0, 111, 242, 13, i*.05);
    block(0x77a7ad, x+11, 4, 9, 24, 192, 5, .26);
    block(0xb37957, x, 7+24*i, 12, 92, 9, 4, .23);
    oval(0x80995d, x-23, 70, 10, 20, 25, 4);
  }
  return mesh(material);
}

function makeArms(root, style, material) {
  return sides.map(side => {
    const sleeve = figurePart();
    sleeve.oval(style.coat, 0, 0, 0, 88, 200, 99);
    const upper = sleeve.mesh(material);
    const arm = figurePart();
    arm.oval(style.coat, 0, 0, 155, 77, 71, 213);
    arm.oval(style.skin, 0, 0, 375, 68, 65, 76);
    arm.oval(style.skin, -side*46, 24, 389, 31, 32, 36);
    const forearm = arm.mesh(material);
    root.add(upper, forearm);
    return { side, upper, forearm };
  });
}

const down = new THREE.Vector3(0,-1,0);
const segment = new THREE.Vector3();

export function poseArms(person, swing, support, sitting = 0) {
  if (!person.limbs) return;
  const { style, map } = person;
  const { lerp } = THREE.MathUtils;
  const shoulder = 1.35*style.height/1.73;
  const x = .315*style.build;
  // La superficie está a .975 m y el radio de la mano es .065 m.
  const wristHeight = 1.04;
  for (const { side, upper, forearm } of person.limbs) {
    const stride = side*swing;
    const angle = map ? -.15 + .05*stride : .34*stride;
    const elbowY = lerp(shoulder-.31*Math.cos(angle), wristHeight+.07, support);
    const elbowZ = lerp(-.31*Math.sin(angle), .235, support);
    const elbowX = x + .025*(1-support);
    segment.set(side*(elbowX-x), elbowY-shoulder, elbowZ);
    upper.position.set(side*x, shoulder, 0).addScaledVector(segment,.5);
    upper.scale.y = (segment.length()+.13)/400;
    upper.quaternion.setFromUnitVectors(down, segment.normalize());
    forearm.position.set(side*elbowX, elbowY, elbowZ);
    const relaxed = map ? -.08 : 1.31 + .32*stride - 1.16*sitting;
    const pitch = lerp(relaxed, Math.asin(.07/.375), support) - .29*Math.sin(Math.PI*support);
    const innerArm = (person.id === "couple" && side === 1) || (person.id === "companion" && side === -1);
    const yaw = map ? Math.asin((elbowX-.17)/.375) : lerp(.04, innerArm ? .43 : .23, support);
    forearm.rotation.set(pitch, -side*yaw, 0, "YXZ");
    if (map && side === 1) {
      map.position.set(0, elbowY-.375*Math.sin(pitch)+.025, elbowZ+.375*Math.cos(pitch)*Math.cos(yaw));
      map.rotation.x = -1.08*support;
    }
  }
}

export function makeCustomerModel(id, irisMaterial, material, walking = false) {
  const style = { ...looks[id], build: looks[id].build * .90 };
  const { head, mouth, smileHair } = makeFace(id, style, irisMaterial, material);
  const root = new THREE.Group();
  head.position.y = style.height;
  const person = { id, root, head, mouth, smileHair, style, expression: material.uniforms.expression.value };
  if (walking !== "garlic") {
    // Compensar el escalón de la pareja cuando se acercan a la barra.
    person.counterOffset = id === "companion" ? .265 : .13;
    person.limbs = makeArms(root, style, material);
    if (id === "tourist") {
      person.map = makeMap(material);
      root.add(person.map);
    }
    poseArms(person, 0, walking ? 0 : 1);
  }
  root.add(makeBody(id, style, material, walking, person), head);
  return person;
}
