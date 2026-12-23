import * as THREE from "three";

const { smoothstep, lerp } = THREE.MathUtils;

// Secciones de la mano derecha de la pantalla. Los dedos comparten las
// falanges de la pose abierta y la cerrada, incluidas las uñas curvadas.
function handGeometry(grip) {
  const positions = [], indices = [], pigment = [];
  const sides = 12;
  function sweep(path) {
    const centers = path.map(([x,y,z]) => new THREE.Vector3(x,y,z));
    const tangent = new THREE.Vector3(), width = new THREE.Vector3(), depth = new THREE.Vector3();
    const point = new THREE.Vector3();
    for (let j = 0; j < path.length; j++) {
      const [, , , radius, shade, flat = .87] = path[j];
      tangent.subVectors(centers[Math.min(j+1, path.length-1)], centers[Math.max(0,j-1)]).normalize();
      if (!j) width.set(1, 0, 0);
      // Transportar la sección a lo largo del dedo sin retorcer la uña.
      depth.crossVectors(width, tangent).normalize();
      width.crossVectors(tangent, depth);
      const base = pigment.length;
      for (let i = 0; i < sides; i++) {
        const angle = 2*Math.PI*i/sides;
        point.copy(centers[j]).addScaledVector(width, radius*Math.cos(angle))
          .addScaledVector(depth, flat*radius*Math.sin(angle));
        positions.push(point.x, point.y, point.z);
        pigment.push(shade);
        if (!j) continue;
        const a = base+i, b = base+(i+1)%sides;
        indices.push(a-sides, a, b, a-sides, b, b-sides);
      }
    }
  }

  // Antebrazo, muñeca y palma. La base del brazo se pierde en la oscuridad.
  sweep([
    [.04,-1.36,-.27,.18,0,.7], [.02,-.76,-.12,.125,.09,.83],
    [0,-.48,-.05,.096,.35,.84], [0,-.405,-.04,.112,.51,.78],
    [0,-.38,-.033,.102,.39,.81], [-.015,-.29,-.02,.164,.62,.62],
    [-.012,-.18,0,.202,.78,.49], [0,-.055,0,.226,.72,.35],
    [0,.023,0,.214,.57,.33], [0,.063,0,.16,.55,.25], [0,.072,0,0,.38],
  ]);
  // Pulgar opuesto al resto de los dedos.
  sweep([
    [-.068,-.29,.022,.073,.44], [-.14,-.215,.05,.09,.74],
    [-.215,-.164,.059,.067,.63], [-.279,-.134,.084,.05,.53],
    [-.32,-.114,.103,.054,.74], [-.384,-.085,.13+.055*grip,.041,.62],
    [-.423,-.073,.145+.09*grip,.042,.72], [-.47,-.07-.055*grip,.16+.12*grip,.033,.46],
    [-.492,-.078-.08*grip,.168+.13*grip,.031,.16,.55],
    [-.53,-.098-.113*grip,.163+.14*grip,.021,.11,.42],
    [-.566,-.14-.15*grip,.14+.14*grip,.001,.22],
  ]);

  for (const [root, height, spread, size] of [
    [-.161,.61,-.31,1], [-.05,.71,-.105,1.04], [.064,.66,.13,.96], [.17,.51,.38,.82],
  ]) {
    const path = [];
    // Altura y profundidad de cada articulación antes y después del agarre.
    for (const [y,z,curledY,curledZ,radius,shade] of [
      [-.06,0,-.06,0,.056,.48], [.06,.008,.06,.008,.059,.67],
      [.14,.027,.14,.048,.048,.74], [.36,.072,.34,.17,.036,.82],
      [.45,.086,.42,.23,.047,.89], [.49,.09,.45,.26,.043,.49],
      [.53,.103,.46,.30,.039,.78], [.69,.144,.47,.46,.031,.73],
      [.73,.16,.46,.50,.035,.83], [.77,.18,.435,.53,.032,.49],
      [.85,.226,.37,.575,.029,.68], [.9,.255,.315,.595,.03,.2],
      [.96,.31,.23,.604,.022,.105], [1,.37,.15,.592,.012,.13],
      [1.01,.43,.09,.56,.001,.27],
    ]) {
      const x = root + height*spread*Math.min(y,.74) - Math.max(0,y-.5)*(.09+.13*grip);
      path.push([x, height*lerp(y,curledY,grip), height*lerp(z,curledZ,grip),
        radius*size, shade, y >= .9 ? .48 : .88]);
    }
    sweep(path);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("pigment", new THREE.Float32BufferAttribute(pigment, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildHands({grain, cracks}) {
  const geometry = handGeometry(0);
  const closed = handGeometry(1);
  geometry.setAttribute("closed", closed.attributes.position);
  geometry.setAttribute("closedNormal", closed.attributes.normal);
  const hands = new THREE.Group();
  for (const side of [-1, 1]) {
    const material = new THREE.ShaderMaterial({
      uniforms: { grain, cracks, grip: { value: 0 } },
      vertexShader: `
        uniform float grip;
        attribute vec3 closed, closedNormal;
        attribute float pigment;
        varying vec3 n, skin;
        varying float shade;
        void main() {
          n = normalMatrix * mix(normal, closedNormal, grip);
          skin = position;
          shade = pigment;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(mix(position, closed, grip), 1.);
        }`,
      fragmentShader: `
        uniform sampler2D grain, cracks;
        varying vec3 n, skin;
        varying float shade;
        void main() {
          vec3 norm = normalize(n);
          vec2 p = skin.xy + .38*skin.z;
          float marks = texture2D(cracks, vec2(.64,.53)+p*vec2(.68,.59)).r;
          float stain = texture2D(grain, p*.24).r - .5;
          float pores = texture2D(grain, p*2.7).r - .5;
          float light = max(0.,dot(norm,normalize(vec3(-.46,.8,.44))));
          float rim = pow(1.-abs(norm.z), 2.);
          vec3 bone = mix(vec3(.081,.105,.14), vec3(.78,.8,.74), light);
          bone += .18*stain + .13*pores;
          bone *= shade * (.42 + .58*marks);
          bone += vec3(.29,.46,.55)*rim*smoothstep(-.72,-.19,skin.y);
          gl_FragColor = vec4(bone,1.);
        }`,
      toneMapped: false,
    });
    const hand = new THREE.Mesh(geometry, material);
    hand.userData.side = side;
    hands.add(hand);
  }
  return hands;
}

export function poseHands(r, reach, grip, tremor, clamp = 0, lunge = 0) {
  const projection = r.camera.projectionMatrix.elements;
  const height = 1 / projection[5];
  const aspect = projection[5] / projection[0];
  const narrow = 1 - smoothstep(aspect, .9, 1.48);
  const size = Math.min(1 - .11*narrow, aspect);
  const depth = lerp(.82, .48, reach) - .15*clamp;
  const scale = height * depth * size * (lerp(.95, 1.49, reach) + .49*clamp);
  const spread = Math.min(aspect*.99, 1.46) + (.07 - .055*reach + .07*clamp)*size + 1.6*aspect*lunge;
  const lift = -.52 + (.57 - .21*narrow)*reach + .018*tremor;
  for (const hand of r.jumpHands.children) {
    const side = hand.userData.side;
    hand.position.set(side*spread*height*depth, (lift + .07*side)*depth*height, -depth);
    hand.scale.set(side*scale, scale, scale*(.62 - .14*clamp));
    hand.rotation.set(.11, -side*(.53+.50*reach+.1*clamp), side*(.24+.08*reach+.022*tremor), "ZYX");
    hand.material.uniforms.grip.value = smoothstep(grip + side*.046, 0, 1);
  }
}
