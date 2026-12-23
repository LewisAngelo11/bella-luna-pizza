import * as THREE from "three";
import { seeded } from "../render/texUtils.js";

// Los pinos, el sotobosque y las piedras forman una sola malla estática.
export function woodland(wind) {
  const random = seeded(1997);
  const vertices = [], colors = [], faces = [];
  const sway = [];
  const color = new THREE.Color();
  function point(x, y, z, tint, brightness) {
    vertices.push(x,y,z);
    color.setHex(tint).multiplyScalar(brightness);
    colors.push(color.r,color.g,color.b);
    return vertices.length/3 - 1;
  }

  function crown(x, y, z, radius, height, tint, sides, roughness) {
    const tip = point(x, y + height, z, tint, 1.3);
    const base = point(x, y - height*.1, z, tint, .22);
    const offset = random()*Math.PI;
    for (let i = 0; i < sides; i++) {
      const angle = offset + i * Math.PI*2/sides;
      const r = radius * (.85 + .22*random() - (i%2)*roughness);
      const edge = point(x+r*Math.cos(angle), y+height*roughness*(random()-.65),
        z+r*Math.sin(angle), tint, .42+.44*random());
      const next = i === sides-1 ? base+1 : edge+1;
      faces.push(tip,next,edge, base,edge,next);
    }
  }

  function pine(x, z, height) {
    const first = vertices.length;
    const tint = random() < .5 ? 0x234340 : 0x203645;
    const width = height * (.14 + .07*random());
    crown(x,0,z,height*.027,height*.89,0x42332c,7,0);
    for (let j = 0; j < 8; j++) {
      const fraction = j/8;
      const y = height*(.18 + .72*fraction);
      const r = width*(1 - .82*fraction);
      crown(x,y,z,r,Math.min(height-y, height*.31),tint,20,.36);
    }
    // Misma fase en todo el árbol. La flexión crece hacia la punta.
    if (wind) {
      const phase = x*.32 + z*.19 + height*.21;
      const dx = Math.cos(phase), dz = Math.sin(phase);
      for (let i = first; i < vertices.length; i += 3) {
        const bend = Math.max(0, vertices[i+1]/height - .15);
        const amplitude = height*.017*bend*bend;
        sway.push(dx*amplitude, dz*amplitude);
      }
    }
  }

  for (let row = 0; row < 3; row++) {
    for (let x = -32; x < 29; x += 1.9 + random()*2) {
      const height = 5 + random()*7 + row*1.3;
      pine(x, -7 - row*6 - random()*4, height);
    }
  }
  for (const side of [-1,1]) {
    for (let i = 0; i < 16; i++) {
      pine(side*(15 + random()*8), -5+i*1.5, 5+random()*8);
    }
    for (let i = 0; i < 5; i++) {
      pine(side*(8.8+i*1.8), random()*3-1, 4.2+random()*4.5);
    }
    // Dejar libre el paso desde el asfalto hasta la entrada.
    for (let i = 0; i < 180; i++) {
      const front = i < 70;
      const x = side*(front ? 7 + random()*6.4 : 13.4 + random()*2.5);
      const z = front ? 3+random()*1.73 : 5+random()*14;
      const rock = random() < .23;
      const radius = .10+random()*.38;
      crown(x,.015,z,radius,radius*(rock ? .56 : 1.45),rock ? 0x505361 : 0x35492e,8,.21);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({vertexColors:true});
  if (wind) {
    // Los vértices restantes (arbustos y piedras) quedan a cero.
    const weights = new Float32Array(vertices.length/3 * 2);
    weights.set(sway);
    geometry.setAttribute("pineSway", new THREE.BufferAttribute(weights, 2));
    material.onBeforeCompile = shader => {
      shader.uniforms.pineWind = { value: wind };
      shader.vertexShader = `
        attribute vec2 pineSway;
        uniform vec2 pineWind;
      ` + shader.vertexShader.replace("#include <begin_vertex>", `
        #include <begin_vertex>
        transformed.xz += vec2(1.0, 0.24) * dot(pineSway, pineWind);
      `);
    };
  }
  return new THREE.Mesh(geometry, material);
}
