import * as THREE from "three";

// Los detalles del modelo se definen en milímetros. Se reúnen por pieza móvil
// y se conserva el color de cada vértice, sin una llamada de dibujo por detalle.
const sphere = new THREE.SphereGeometry(1, 10, 8);
const box = new THREE.BoxGeometry(1, 1, 1);
const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });

export function figurePart() {
  const vertices = [], normals = [], colors = [], indices = [];
  const matrix = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3();
  const rotation = new THREE.Euler();
  const v = new THREE.Vector3();
  const tint = new THREE.Color();

  function add(geometry, color, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, tilt = 0, pitch = 0) {
    const offset = vertices.length / 3;
    const { position, normal } = geometry.attributes;
    matrix.makeRotationFromEuler(rotation.set(pitch, 0, tilt));
    matrix.scale(v.set(w, h, d)).setPosition(x, y, z);
    normalMatrix.getNormalMatrix(matrix);
    tint.set(color);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix);
      vertices.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix);
      normals.push(v.x, v.y, v.z);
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

  function mesh(material = matte) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    if (material.vertexColors) geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const result = new THREE.Mesh(geometry, material);
    result.scale.setScalar(0.001);
    return result;
  }

  return { oval, block, cord, profile, mesh };
}
