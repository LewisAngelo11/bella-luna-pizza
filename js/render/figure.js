import * as THREE from "three";
import { grainMap } from "./texUtils.js";

// Los detalles del modelo se definen en milímetros. Se reúnen por pieza móvil
// y se conserva el color de cada vértice, sin una llamada de dibujo por detalle.
const sphere = new THREE.SphereGeometry(1, 10, 8);
const box = new THREE.BoxGeometry(1, 1, 1);

// Los clientes siempre están junto al mostrador. Luz de trabajo, contraluz de
// la ventana y reflejo de las lámparas, en el mismo dibujo que el pigmento.
export function portraitMaterial(light) {
  return new THREE.ShaderMaterial({
    vertexColors: true, toneMapped: false,
    uniforms: { grain: { value: grainMap() }, light, expression: { value: new THREE.Vector3() } },
    defaultAttributeValues: { motion: [0, 0, 0] },
    vertexShader: `
      uniform vec3 expression;
      attribute vec3 motion;
      varying vec3 pos, n, pigment;
      void main() {
        pos = position;
        // Párpados, mandíbula y redondeo de labios, en milímetros.
        vec3 p = position;
        p.y += motion.x*(1.-expression.x) + motion.y*expression.y;
        p.x += motion.z*expression.z;
        n = normalize(normalMatrix * normal) * mat3(viewMatrix);
        pigment = sqrt(color);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D grain;
      uniform float light;
      varying vec3 pos, n, pigment;
      void main() {
        vec3 N = normalize(n);
        vec2 p = pos.xy + vec2(.42, .13)*pos.z;
        float cloth = step(600., pos.y);
        float mottling = texture2D(grain, p*.00036).r - .5;
        float tooth = texture2D(grain, p*.0022).r - .5;
        float key = max(0., dot(N, vec3(-.43,.63,.645)));
        float rim = 1.-clamp(N.z,0.,1.);
        float moon = max(0., dot(N, vec3(-.89,.36,-.18)));
        float amber = max(0., dot(N, vec3(.92,.32,-.22)));
        // La barbilla oscurece el cuello y el torso pierde luz bajo la barra.
        float under = (1.-smoothstep(26.,236.,abs(pos.x)))*smoothstep(1290.,1490.,pos.y);
        float falloff = mix(1.,.51+.49*smoothstep(898.,1350.,pos.y),cloth);
        vec3 shade = vec3(.30,.325,.415) + vec3(.91,.78,.64)*key*light;
        vec3 c = pigment * shade * (1.-.68*under) * falloff;
        c *= 1. + .21*mottling + .29*tooth;
        c += vec3(.23,.43,.54) * moon*moon * (.22+rim);
        c += vec3(.43,.216,.092) * amber*amber * rim * light;
        c += vec3(.078,.075,.072) * pow(max(0.,dot(N,vec3(-.26,.4,.877))),24.)
             * (1.-cloth) * light;
        gl_FragColor = vec4(c,1.);
      }`,
  });
}

export function figurePart() {
  const vertices = [], normals = [], colors = [], indices = [];
  const motion = [];
  const matrix = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3();
  const rotation = new THREE.Euler();
  const v = new THREE.Vector3();
  const tint = new THREE.Color();

  function add(geometry, color, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, tilt = 0, pitch = 0) {
    matrix.makeRotationFromEuler(rotation.set(pitch, 0, tilt));
    matrix.scale(v.set(w, h, d)).setPosition(x, y, z);
    append(geometry, color);
  }

  function append(geometry, color) {
    const offset = vertices.length / 3;
    const { position, normal, color: paint } = geometry.attributes;
    normalMatrix.getNormalMatrix(matrix);
    tint.set(color);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix);
      vertices.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix);
      normals.push(v.x, v.y, v.z);
      if (paint) tint.fromBufferAttribute(paint, i);
      colors.push(tint.r, tint.g, tint.b);
    }
    for (const i of geometry.index.array) indices.push(offset + i);
  }

  function oval(...args) { add(sphere, ...args); }
  function block(...args) { add(box, ...args); }

  function cord(color, radius, points) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(path, points.length * 3, radius, 6), color);
  }

  // Secciones elípticas, de abajo arriba [altura, radio X, radio Z, avance].
  function profile(color, rows, sides = 16) {
    const positions = [], faces = [];
    for (const [i, [y, w, d, z = 0]] of rows.entries()) {
      for (let j = 0; j < sides; j++) {
        const a = j * 2 * Math.PI / sides;
        positions.push(w * Math.sin(a), y, z + d * Math.cos(a));
        if (!i) continue;
        const k = (i - 1) * sides + j;
        const n = (i - 1) * sides + (j + 1) % sides;
        faces.push(k, n, k + sides, n, n + sides, k + sides);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    add(geometry, color);
  }

  // Relieves con color por vértice, integrados en la pieza móvil.
  function surface(cols, rows, sample) {
    const positions = [], paint = [], faces = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const [x, y, z, color, blink, jaw, round] = sample(i / cols, j / rows);
        if (blink || jaw || round) {
          const k = vertices.length + positions.length;
          motion[k] = blink || 0;
          motion[k+1] = jaw || 0;
          motion[k+2] = round || 0;
        }
        positions.push(x, y, z);
        tint.set(color);
        paint.push(tint.r, tint.g, tint.b);
        if (!i || !j) continue;
        const k = j * (cols + 1) + i;
        faces.push(k-cols-2, k-cols-1, k, k-cols-2, k, k-1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(paint, 3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    add(geometry, 0xffffff);
  }

  function mesh(material, followChin = false) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    if (motion.length || followChin) {
      const offsets = new Float32Array(vertices.length);
      motion.forEach((value, i) => { offsets[i] = value; });
      if (followChin) {
        for (let i = 1; i < vertices.length; i += 3) {
          if (!offsets[i]) offsets[i] = -22*THREE.MathUtils.smoothstep(-vertices[i],125,177);
        }
      }
      geometry.setAttribute("motion", new THREE.BufferAttribute(offsets, 3));
    }
    if (material.vertexColors) geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const result = new THREE.Mesh(geometry, material);
    result.scale.setScalar(0.001);
    return result;
  }

  // Integrar las piezas que permanecen inmóviles en la pose del mostrador.
  function bake(part, scale) {
    part.updateMatrix();
    matrix.makeScale(1/scale.x, 1/scale.y, 1/scale.z).multiply(part.matrix);
    append(part.geometry, 0xffffff);
    part.removeFromParent();
  }

  return { oval, block, cord, profile, surface, mesh, bake };
}
