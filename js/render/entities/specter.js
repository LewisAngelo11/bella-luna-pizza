import * as THREE from "three";
import { texCanvas } from "../texUtils.js";

// Reproducible en el visor y en cualquier turno. No consume el azar del juego.
function seeded(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const { smoothstep, lerp } = THREE.MathUtils;
const bell = (x, y) => Math.exp(-x*x - y*y);

// Máscara de pigmento sobre la piel. Las grietas se bifurcan desde las órbitas.
function patina() {
  const random = seeded(162);
  const texture = texCanvas((ctx, width, height) => {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.scale(width / 2, -height / 2.4);
    ctx.translate(1, -1.3);
    function fissure(x, y, angle, steps, thickness) {
      const start = angle;
      for (let i = 0; i < steps; i++) {
        const size = thickness * (1 - i / steps);
        ctx.beginPath();
        ctx.moveTo(x, y);
        angle = lerp(angle, start, 0.35) + (random() - 0.5) * 1.25;
        const length = 0.008 + random() * 0.029;
        x += Math.cos(angle) * length;
        y += Math.sin(angle) * length;
        ctx.lineWidth = size;
        ctx.lineTo(x, y);
        ctx.stroke();
        if (size > 0.002 && random() < 0.15) {
          fissure(x, y, angle + (random() < 0.5 ? 1 : -1), 7, size * 0.48);
        }
      }
    }
    ctx.lineCap = "round";
    for (const s of [-1, 1]) {
      for (let i = 0; i < 36; i++) {
        const a = random() * Math.PI * 2;
        ctx.strokeStyle = "rgba(10, 8, 15," + (0.18 + random() * 0.54) + ")";
        fissure(s*0.32 + 0.19*Math.cos(a), 0.24 + 0.13*Math.sin(a), a,
          6 + Math.floor(random()*14), 0.002 + random()*0.009);
      }
      for (let i = 0; i < 28; i++) {
        const x = 0.18 + random() * 0.34;
        const length = 0.06 + Math.pow(random(), 2) * (x < 0.35 ? 0.36 : 0.81);
        const size = 0.002 + random() * 0.018;
        ctx.strokeStyle = "rgba(14, 12, 22," + (0.2 + random()*0.65) + ")";
        const point = t => [
          s * (x + 0.045 * Math.sin(t * 3.2) + 0.004 * Math.sin(i + t*12) - 0.03*t),
          0.22 - length*t,
        ];
        for (let j = 0; j < 28; j++) {
          const t = j / 28;
          ctx.beginPath();
          ctx.moveTo(...point(t));
          ctx.lineTo(...point(t + 1/28));
          ctx.lineWidth = size * (1.04 - t);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = "rgba(14, 17, 23, 0.53)";
      fissure(s*0.2, 1.06, -1.55, 29, 0.008);
      fissure(s*0.54, 0.82, -1.55 - s*0.75, 16, 0.006);
    }
  }, 768, 896);
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

function grainMap() {
  const random = seeded(87);
  const data = Uint8Array.from({length: 128*128}, () => random()*256);
  const map = new THREE.DataTexture(data, 128, 128, THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// La luz de luna y la sombra de las cavidades no dependen de las luces del local.
function material(uniforms, vertexShader, fragmentShader, transparent = false) {
  return new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent,
    depthWrite: !transparent, side: THREE.DoubleSide, forceSinglePass: true,
    fog: false, toneMapped: false,
  });
}

function geometry(points, indices, attrs, normals = true) {
  const result = new THREE.BufferGeometry();
  result.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  for (const [name, size, values] of attrs) {
    result.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  }
  result.setIndex(indices);
  if (normals) result.computeVertexNormals();
  return result;
}

// Mandíbula articulada detrás de las mejillas. La piel de los lados cede
// gradualmente y la dentadura inferior gira como una pieza rígida.
const hinge = `
  uniform float opening;
  attribute float lower;
  varying vec3 n;
  vec4 place() {
    float a = lower * opening;
    mat2 rotation = mat2(cos(a), sin(a), -sin(a), cos(a));
    vec3 p = position;
    vec2 pivot = vec2(-0.08, -0.25);
    p.yz = rotation * (p.yz - pivot) + pivot;
    p.y -= .14*a + .4*min(a,0.);
    vec3 norm = normal;
    norm.yz = rotation * norm.yz;
    n = normalMatrix * norm;
    return projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;

// La piel y las dos arcadas comparten la misma curva de la boca.
const mouthCenter = x => -0.481 + x*0.036 + x*x*0.54 - 0.015*bell(x/0.068, 0);
const mouthRadius = 0.422, mouthHeight = 0.317;

function face(uniforms) {
  const points = [], indices = [], lower = [], features = [];
  const cols = 124, rows = 142;
  // Superficie continua. El relieve produce sombras en nariz, arcos y labios.
  for (let j = 0; j <= rows; j++) {
    const y = -1.055 + j/rows * 2.28;
    const w = 0.826 * Math.sqrt(Math.max(0, 1 - ((y - 0.085) / 1.14) ** 2))
      * (0.79 + 0.21 * smoothstep(y, -0.73, 0.12) + 0.055 * bell(0, (y + 0.82) / 0.18));
    for (let i = 0; i <= cols; i++) {
      const angle = (i/cols - 0.5) * Math.PI;
      const x = w * Math.sin(angle);
      const u = Math.abs(x);
      const ex = (u - 0.323) / 0.217;
      const ey = (y - 0.224 + ex * 0.027 + x*0.028) / 0.159;
      const orbit = Math.hypot(ex, ey);
      const lipY = (y - mouthCenter(x)) / mouthHeight;
      const mouth = Math.hypot(x / mouthRadius, lipY);
      const nostril = Math.hypot((u-0.064)/0.041, (y+0.07 - (u-0.064)*0.32)/0.026);

      let z = Math.cos(angle) * (0.63 - 0.16*smoothstep(-y, 0.3, 1.1))
        - 0.17*y*y - 0.09*smoothstep(y, 0.58, 1.2);
      z -= 0.247 * Math.exp(-orbit*orbit*0.92);
      z += 0.065 * bell(ex/1.1, (ey-1.28)/0.44);
      z += 0.033 * bell(ex, (ey+1.16)/0.18);
      z += 0.092 * bell((u-0.48)/0.194, (y+0.016)/0.11);
      z -= 0.106 * bell((u-0.54)/0.123, (y+0.26)/0.2);
      z -= 0.043 * bell((u + y*0.68 - 0.111)/0.037, (y+0.185)/0.14);
      z += 0.109 * bell(x/0.082, (y-0.12)/0.248);
      z += 0.131 * bell(x/0.089, (y+0.022)/0.087);
      z += 0.071 * bell((u-0.107)/0.047, (y+0.043)/0.056);
      z -= 0.079 * Math.exp(-nostril*nostril);
      z += 0.061 * Math.exp(-(((mouth-1.038)/0.1)**2));
      z -= 0.48 * (1 - smoothstep(mouth, 0.66, 1.006));
      z += 0.004 * Math.sin(x*24+y*9) * Math.sin(y*37-x*8);
      points.push(x, y, z);
      features.push(orbit, mouth, nostril, ey);
      lower.push(smoothstep(-y, 0.21 - x*x*0.6, 0.72 - x*x*0.5));
      if (!i || !j) continue;
      const k = j*(cols+1)+i;
      indices.push(k-cols-2, k-cols-1, k, k-cols-2, k, k-1);
    }
  }
  const geo = geometry(points, indices, [["lower",1,lower], ["features",4,features]]);
  const mat = material(uniforms, hinge + `
    attribute vec4 features;
    varying vec4 f;
    varying vec2 skin;
    void main() {
      skin = position.xy;
      f = features;
      gl_Position = place();
    }`, `
    varying vec3 n;
    varying vec2 skin;
    varying vec4 f;
    uniform sampler2D cracks;
    uniform sampler2D grain;
    uniform float gleam;
    float noiseAt(vec2 p) { return texture2D(grain, p).r - .5; }
    void main() {
      vec2 p = skin;
      vec3 normal = normalize(n);
      float stain = noiseAt(p*.073) + .6*noiseAt(p*.266) + .4*noiseAt(p*.72);
      float pores = noiseAt(p*3.75);
      float marks = texture2D(cracks, (p + vec2(1., 1.1)) / vec2(2., 2.4)).r;
      float light = max(0., dot(normal, normalize(vec3(-.54,.79,.45))));
      float edge = 1.-abs(normal.z);
      float side = 1.-smoothstep(.46, .83, abs(p.x)+.035*stain);
      float forehead = 1.-.97*smoothstep(.62,1.13,p.y+.27*abs(p.x)+.037*stain);
      vec3 c = mix(vec3(.09,.115,.15), vec3(.79,.812,.76), light);
      c += vec3(.12,.175,.21)*edge*edge + .07 + .124*stain + .108*pores;
      c *= (.22+.78*side) * forehead * (.1+.9*marks);
      float socket = f.x + .08*stain;
      float lip = f.y + .023*stain;
      c *= 1.-.57*(1.-smoothstep(.9,1.62,socket));
      c *= .53+.47*smoothstep(.92,1.34,lip);
      c *= .04+.96*smoothstep(.6,1.5,f.z);
      c *= 1.-.3*smoothstep(-.12,-.05,p.y)*smoothstep(.0,.034,-p.y)*(1.-smoothstep(.05,.157,abs(p.x)));
      vec3 abyss = vec3(.006,.006,.012);
      c = mix(abyss, c, smoothstep(.8,1.14,socket));
      c = mix(abyss, c*mix(vec3(.6,.32,.42),vec3(1.),smoothstep(1.,1.22,lip)),smoothstep(.9,1.05,lip));
      vec2 gaze = vec2(abs(p.x)-.315, p.y-.214 + p.x*.026);
      float eye = length(gaze);
      float glint = 1.-smoothstep(.018,.025,eye);
      vec3 iris = vec3(.48,.78,.87) * exp(-eye*24.) * .69;
      iris += glint*vec3(.73,.85,.87);
      iris += vec3(.26,.33,.36)*exp(-abs(eye-.032)*310.);
      c += iris * gleam;
      gl_FragColor = vec4(c,1.);
    }`);
  return new THREE.Mesh(geo, mat);
}

// Dos arcadas en una malla. Se hunden en la sombra al llegar a las comisuras.
function teeth(uniforms) {
  const random = seeded(655);
  const points = [], indices = [], lower = [], tint = [];
  const sides = 8;
  for (const bottom of [0, 1]) {
    const count = bottom ? 15 : 14;
    for (let i = 0; i < count; i++) {
      const x = (i / (count - 1) - 0.5) * 0.739;
      const dy = bottom ? 1 : -1;
      const y = mouthCenter(x) - dy * mouthHeight * Math.sqrt(0.969**2 - (x/mouthRadius)**2);
      const z = bottom ? 0.414 - x*x*0.93 : 0.592 - x*x*0.69;
      const height = (bottom ? 0.092 : 0.13) * (0.58 + 0.66*random());
      const width = (bottom ? 0.022 : 0.026) * (0.82+random()*0.36);
      const slant = (random()-0.5)*0.037 - 0.044*x;
      const shade = (0.65 + 0.35*random()) * (1 - x*x*4.8) * (bottom ? 0.67 : 1);
      const chipped = random() < 0.31;
      const base = lower.length;
      for (const [h, size] of [[0,0.75], [0.35,1], [0.87,chipped ? 0.4 : 0.91], [1,0.06]]) {
        for (let a = 0; a < sides; a++) {
          const angle = a / sides * 2 * Math.PI;
          const k = lower.length;
          points.push(
            x + slant*h + width*size*Math.sin(angle),
            y + dy*(height*h + Math.sin(angle)*size*slant*0.3),
            z - 0.05*h*h + width*size*Math.cos(angle),
          );
          lower.push(bottom);
          tint.push(shade*smoothstep(h, -0.08, 0.67));
          if (k < base + sides) continue;
          const next = a === sides-1 ? k+1-sides : k+1;
          indices.push(k-sides, next-sides, k, next-sides, next, k);
        }
      }
    }
  }
  const geo = geometry(points, indices, [["lower",1,lower], ["tint",1,tint]]);
  const mat = material(uniforms, hinge + `
    attribute float tint;
    varying float shade;
    void main() {
      shade = tint;
      gl_Position = place();
    }`, `
    varying vec3 n;
    varying float shade;
    void main() {
      float light = max(0., dot(normalize(n) * (gl_FrontFacing ? 1. : -1.), vec3(-.48,.57,.66)));
      vec3 bone = mix(vec3(.133,.118,.12), vec3(.74,.71,.61),light);
      gl_FragColor = vec4(bone * shade, 1.);
    }`);
  return new THREE.Mesh(geo, mat);
}

// Contraluz difuso. El mismo grano da forma al contorno y a las hebras de niebla.
function shroud(uniforms) {
  const mat = material(uniforms, `
    varying vec2 pos;
    void main() {
      pos = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`, `
    varying vec2 pos;
    uniform float drift;
    uniform sampler2D grain;
    void main() {
      vec2 p = pos;
      vec2 flow = vec2(p.x * .049, p.y * .022 - drift * .012);
      float cloud = texture2D(grain, flow).r - .5;
      flow.x += .004*cloud + .005*sin(4.*p.y+drift*2.);
      float wisp = texture2D(grain, flow*vec2(4.6,1.4)).r - .5;
      float v = abs(p.x+.052*sin(p.y*2.7));
      float width = .94+.37*smoothstep(.42,2.,-p.y);
      float d = length(vec2(v/width, max(p.y-.33,0.)/.99));
      d += .065*cloud + .07*wisp + .07*sin(4.*p.y+drift*2.);
      float fade = 1.-smoothstep(1.04,2.54,-p.y+.53*cloud+.35*wisp);
      float glow = exp(-pow(abs(d-1.07)*2.6,1.6));
      float hood = 1.-smoothstep(.95,1.07,d);
      float alpha = mix(glow*(.63+.46*cloud+.4*wisp),1.,hood)*fade;
      vec3 color = mix(vec3(.23,.39,.47),vec3(.008,.013,.024),hood);
      color += vec3(.08,.15,.18)*smoothstep(.62,1.,d)*hood*(.5+wisp);
      gl_FragColor = vec4(color,alpha);
    }`, true);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6, 5.8), mat);
  mesh.position.z = -0.39;
  mesh.renderOrder = 1;
  return mesh;
}

// Mechones curvos alrededor de las sienes. Una sola geometría para el velo
// y los cabellos sueltos. Las puntas flotan más que las raíces.
function strands(uniforms) {
  const random = seeded(1842);
  const points = [], indices = [], flow = [];
  const steps = 36;
  for (const side of [-1, 1]) {
    for (let strand = 0; strand < 85; strand++) {
      const fine = strand > 25;
      const loose = strand > 74;
      const layer = random();
      const off = (layer - 0.5) * 0.35;
      const z = 0.6 - 0.34*layer;
      const sweep = loose ? 0.14+0.33*random() : 0;
      const bend = (random() - 0.5) * 0.33;
      const length = 1.37 + random()*1.18;
      const path = new THREE.CatmullRomCurve3([
        [-.11 + off, 1.205 + 0.1*layer, loose ? 0.27 : 0.074],
        [side*(0.34 + off - sweep*.6) - .1, 1.09 + off*.68 + bend*.43, loose ? 0.53 : z*.73],
        [side*(0.655 + off - sweep), .67 + off - sweep*.3, loose ? 0.68 : z],
        [side*(0.83 + off - sweep*.56) + bend*.39, .18, z + sweep*.53],
        [side*(0.76 + off + bend*.47), -.47, z*.78],
        [side*(0.79 + off + bend), -1.02, z*.51],
        [side*(1.04 + off*2 - bend), -length, -0.065],
      ].map(p => new THREE.Vector3(...p)));
      const width = fine ? 0.002+random()*0.016 : .062+random()*.12;
      const phase = random()*6.283;
      const base = points.length/3;
      // Reutilizar las muestras contiguas para calcular la tangente de la cinta.
      const samples = path.getPoints(steps);
      const tangent = new THREE.Vector3();
      for (let i = 0; i <= steps; i++) {
        const t = i/steps;
        const p = samples[i];
        tangent.subVectors(samples[Math.min(i+1,steps)], samples[Math.max(i-1,0)]).normalize();
        const r = width*(1-0.75*t*t)*(loose ? 0.62 : 1);
        const wave = (.012+.033*t)*Math.sin(phase+t*15);
        for (const s of [-1, 1]) {
          points.push(p.x + wave - s*r*tangent.y, p.y + s*r*tangent.x, p.z);
          flow.push(s, t, phase, layer);
        }
        if (!i) continue;
        const k = base + 2*i;
        indices.push(k-2, k-1, k, k, k-1, k+1);
      }
    }
  }
  const geo = geometry(points, indices, [["flow",4,flow]], false);
  const mat = material(uniforms, `
    attribute vec4 flow;
    uniform float drift;
    varying vec4 hair;
    void main() {
      hair = flow;
      vec3 p = position;
      float t = flow.y;
      p.x += t*t*.15*sin(drift*4.+flow.z+7.*t);
      p.z += t*t*.12*sin(drift*3.2+flow.z*2.);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
    }`, `
    varying vec4 hair;
    uniform sampler2D grain;
    void main() {
      float t = hair.y;
      float fiber = texture2D(grain, vec2(hair.x*.19 + hair.z, t*.028)).r;
      float edge = smoothstep(.44,.97,hair.w);
      float light = .5+.5*cos(hair.z+11.*t);
      vec3 c = vec3(.009,.014,.024) + vec3(.14,.22,.26)*fiber*light*(.29+edge);
      float alpha = (1.-smoothstep(.62,1.,abs(hair.x)))*(1.-smoothstep(.62,.99,t));
      gl_FragColor = vec4(c,alpha*(.59+.41*fiber));
    }`, true);
  const mesh = new THREE.Mesh(geo,mat);
  mesh.renderOrder = 2;
  return mesh;
}

export function buildSpecter(group) {
  const uniforms = {
    opening: { value: 0 },
    gleam: { value: 1 },
    drift: { value: 0 },
    grain: { value: grainMap() },
    cracks: { value: patina() },
  };
  group.add(shroud(uniforms), face(uniforms), teeth(uniforms), strands(uniforms));
  return uniforms;
}
