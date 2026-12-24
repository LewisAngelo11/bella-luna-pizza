import * as THREE from "three";
import { createNoise2D } from "../../vendor/simplex-noise.js";
import { texCanvas } from "./texUtils.js";

// Un campo continuo por sesión. Los materiales lo muestrean al crearse.
export const noise = createNoise2D();

// Una textura pequeña compartida evita leer y reescribir los píxeles de cada lienzo.
let grainLayer;
export function grain(ctx, width, height, amount = 20) {
  if (!grainLayer) {
    grainLayer = document.createElement("canvas");
    grainLayer.width = grainLayer.height = 192;
    const source = grainLayer.getContext("2d");
    const image = source.createImageData(192, 192);
    for (let i = 0; i < 192 * 192; i++) {
      const x = i % 192, y = Math.floor(i / 192);
      const value = 128 + 84 * noise(x / 17, y / 17) + 128 * (Math.random() - 0.5);
      image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = value;
      image.data[i * 4 + 3] = 255;
    }
    source.putImageData(image, 0, 0);
  }
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = amount / 230;
  ctx.drawImage(grainLayer, 0, 0, width, height);
  ctx.restore();
}

// Una sola textura en movimiento para toda la cortina de lluvia.
export function rainSheet(parent, x, y, z, width, height, opacity) {
  const map = texCanvas((ctx, w, h) => {
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * w, y = Math.random() * h;
      const len = 3 + Math.random() * 15;
      ctx.strokeStyle = 'rgba(180,215,255,' + (0.12 + Math.random() * 0.55) + ')';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.24, y + len);
      ctx.stroke();
    }
  }, 512, 512);
  map.anisotropy = 1;
  map.repeat.set(width / height, 1);
  const rain = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, toneMapped: false }));
  rain.position.set(x, y, z);
  parent.add(rain);
  return map;
}

// Bancos de niebla a distinta profundidad. Solo se genera la textura al
// desbloquear el sábado y el movimiento se limita a desplazar sus UV.
let mistTexture;
function mistMap() {
  mistTexture ??= texCanvas((ctx,w,h) => {
    const pixels = ctx.createImageData(w,h);
    for (let y=0; y<h; y++) {
      const v = y/h;
      for (let x=0; x<w; x++) {
        const u = x/w;
        const cloud = .52 + .32*noise(5*u,4*v) + .16*noise(13*u,9*v) + .07*noise(31*u,19*v);
        const veil = THREE.MathUtils.smoothstep(v + cloud*.28,.22,.98);
        const i = 4*(y*w+x);
        pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = 255;
        pixels.data[i+3] = 255*cloud*veil*(1-THREE.MathUtils.smoothstep(v,.72,1));
      }
    }
    ctx.putImageData(pixels,0,0);
  },256,128);
  const map = mistTexture.clone();
  map.wrapS = THREE.MirroredRepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 1;
  return map;
}

function indoorMist(group) {
  // Caras interiores de las paredes tras invertir Z al montar la sala.
  const width = 2 * (5.7 - .125);
  const back = -13.2 + .125;
  const front = 7.2 - .14;
  const depth = front - back;
  const floorSlice = new THREE.PlaneGeometry(width, depth);
  floorSlice.rotateX(-Math.PI / 2);

  // Estratos bajos con bordes transparentes, dibujados del suelo hacia
  // la cámara en una sola llamada. La niebla se disipa junto a los muros.
  const map = mistMap();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: map },
      drift: { value: map.offset },
      roomSize: { value: new THREE.Vector2(width, depth) },
      tint: { value: new THREE.Color(0xa6c3cf) },
    },
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      varying vec2 mistUv;
      varying vec3 worldPoint;
      void main() {
        mistUv = uv;
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.);
        worldPoint = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform sampler2D map;
      uniform vec2 drift, roomSize;
      uniform vec3 tint;
      varying vec2 mistUv;
      varying vec3 worldPoint;
      void main() {
        vec2 wallDistance = min(mistUv, 1. - mistUv) * roomSize;
        float boundary = smoothstep(0., 1.6, min(wallDistance.x, wallDistance.y));
        vec3 ray = worldPoint - cameraPosition;
        float distanceFade = smoothstep(.9, 3.8, length(ray));
        float angleFade = smoothstep(.02, .11, abs(normalize(ray).y));
        // Muestrear solo la parte más densa del mismo mapa que usa el exterior.
        vec2 uv = vec2(mistUv.y * 1.65 + drift.x + .21 * worldPoint.y,
                       .49 + .2 * mistUv.x + .047 * worldPoint.y);
        float cloud = texture2D(map, uv).a;
        float folds = texture2D(map, vec2(uv.x * .71 + .28, uv.y + .042)).a;
        float density = clamp((cloud + .35 * folds) * 1.9, 0., 1.);
        float opacity = mix(.12, .025, smoothstep(.07, 1.45, worldPoint.y));
        gl_FragColor = vec4(tint, opacity * density * boundary * distanceFade * angleFade);
        #include <colorspace_fragment>
      }
    `,
  });
  const bank = new THREE.InstancedMesh(floorSlice, material, 14);
  bank.position.z = (back + front) * .5;
  const transform = new THREE.Matrix4();
  for (let i = 0; i < bank.count; i++) {
    bank.setMatrixAt(i, transform.makeTranslation(0, .11 + .1 * i, 0));
  }
  group.add(bank);
}

export function updateSaturdayMist(view, enabled, exterior = false) {
  if (!enabled) {
    if (view.mistBanks) view.mistBanks.visible = false;
    return;
  }
  if (!view.mistBanks) {
    const group = view.mistBanks = new THREE.Group();
    view.scene.add(group);
    if (!view.dawn && !exterior) {
      indoorMist(group);
    } else {
      const plane = new THREE.PlaneGeometry();
      // El amanecer se ve desde el estacionamiento, más de frente que el menú.
      const layers = view.dawn
        ? [[-1.6,6,30,4.8,-.34,.42], [0,1,38,6,-.34,.52]]
        : [[-1,6,30,4.8,-.72,.42], [5,1,38,6,-.72,.52]];
      for (const [x,z,width,height,yaw,opacity] of layers) {
        const material = new THREE.MeshBasicMaterial({
          map: mistMap(), color: 0xa6c3cf, transparent:true, opacity,
          depthWrite:false, fog:false, toneMapped:false,
        });
        const bank = new THREE.Mesh(plane,material);
        bank.userData.width = width;
        bank.position.set(x,height/2-.18,z);
        bank.scale.set(width,height,1);
        bank.rotation.y = yaw;
        group.add(bank);
      }
    }
  }
  view.mistBanks.visible = true;
  view.mistBanks.children.forEach((bank,i) => {
    const map = bank.material.map ?? bank.material.uniforms.map.value;
    if (view.dawn) {
      // Margen para el movimiento lateral y el cambio de encuadre al leer.
      const repeat = Math.max(1, view.camera.aspect / 2);
      bank.scale.x = bank.userData.width * repeat;
      map.repeat.x = repeat;
    }
    map.offset.x = (1-map.repeat.x)/2 + .37*i + view.t*(i === 1 ? -.009 : .014);
  });
}
