import * as THREE from "three";
import { apparitionSmoke, shadowGrain } from "./velkharethShadow.js";
import { velkharethEyes } from "./velkhareth.js";
import { garlicPlate } from "./walk.js";

export const SHADOW_RISE = .85;
export const SHADOW_SINK = 1.42;
export const SHADOW_EXIT = 2.15;
const EYE_HEIGHT = 1.70;

export function buildCounterShadow() {
  const uniforms = {
    grain: { value: shadowGrain() },
    drift: { value: 0 }, gaze: { value: 0 }, eyeWhite: { value: 0 }, forming: { value: 1 },
  };
  const root = new THREE.Group();
  const eyes = velkharethEyes(uniforms);
  eyes.position.set(0,EYE_HEIGHT,.265);
  eyes.scale.set(.42,.72,1);
  eyes.renderOrder = 8;
  root.add(eyes);
  const volume = new THREE.SphereGeometry(1, 32, 24);
  const smoke = [0,1,2].map(layer => {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      uniforms: { ...uniforms, layer: { value: layer } },
      vertexShader: `
        varying vec3 surface, normalView, eye;
        uniform float drift, layer, forming;
        void main() {
          surface = position;
          normalView = normalMatrix * normal;
          vec3 p = position;
          p.x += (.06+.11*layer+.09*forming)*sin(5.*p.y-3.*drift+layer);
          p.z += .07*sin(7.*p.y-drift*4.);
          vec4 view = modelViewMatrix*vec4(p,1.);
          eye = -view.xyz;
          gl_Position = projectionMatrix*view;
        }`,
      fragmentShader: `
        ${apparitionSmoke}
        varying vec3 surface, normalView, eye;
        uniform float layer, forming;
        void main() {
          // El humo asciende por los hombros y se abre sobre la cabeza.
          vec2 q = surface.xy*vec2(1.26,1.48)+surface.z*.23+vec2(layer,-.27*drift);
          vec3 f = eddy(q,.64);
          float rim = dot(normalize(normalView),normalize(eye));
          float y = surface.y+.08*f.g;
          float width = .76-.36*smoothstep(.02,.44,y);
          float outline = min(width-abs(surface.x),.62-y);
          float edge = max(outline,smokeCrest(surface.x,(y-.4)*2.6))+.11*f.b;
          float core = smoothstep(.02,.3,outline);
          vec4 smoke = blackSmoke(q,f,edge,core,.5*layer);
          smoke.a *= smoothstep(.04,.55,rim)*(1.-smoothstep(.6,1.,abs(y)));
          smoke.a *= (1.-.26*layer)*(1.-smoothstep(.7,1.,forming));
          gl_FragColor = smoke;
        }`,
    });
    const cloud = new THREE.Mesh(volume, material);
    cloud.scale.set(.64+.19*layer,.96+.19*layer,.4+.05*layer);
    cloud.renderOrder = 3-layer;
    root.add(cloud);
    return cloud;
  });
  const plate = garlicPlate();
  root.add(plate);
  return { root, smoke, eyes, uniforms, delivery: { plate } };
}

export function poseCounterShadow(person, { age, resolved, exitTime, whiteEyes }) {
  const { smoothstep } = THREE.MathUtils;
  const rise = smoothstep(age, 0, SHADOW_RISE);
  const sink = smoothstep(exitTime, SHADOW_SINK, SHADOW_EXIT);
  const presence = rise * (1 - sink);
  const t = age + exitTime;
  person.root.position.set(0, -.67*(1-presence), .13);
  person.root.scale.set(.63 + .37*presence, .64 + .36*presence, 1);
  person.eyes.position.y = EYE_HEIGHT + .012*Math.sin(t*1.7);
  person.smoke.forEach((cloud, i) => {
    cloud.position.set(.035*Math.sin(2*t+i),1.52+.12*i+.04*Math.sin(3*t+i), -.19 - .08*i);
  });
  person.uniforms.drift.value = t;
  person.uniforms.forming.value = 1 - presence;
  person.eyes.visible = presence > .72;
  person.uniforms.gaze.value = smoothstep(presence,.72,.96) * (.9+.1*Math.sin(5*t));
  // Un destello breve al empezar la atención, que se repite mientras espera.
  const blink = (age - SHADOW_RISE - .1) % 1.35;
  person.uniforms.eyeWhite.value = whiteEyes
    ? smoothstep(blink, 0, .09) * (1 - smoothstep(blink, .17, .32)) *
      (1 - smoothstep(exitTime, 0, .16))
    : 0;
  person.delivery.plate.visible = resolved && !whiteEyes && sink < .5;
  const slide = smoothstep(exitTime, 0, 1);
  const lift = smoothstep(exitTime, .88, SHADOW_SINK);
  const plate = person.delivery.plate;
  plate.position.set(0, 1.04 + .105*Math.sin(Math.PI*slide) + .22*lift, 1.54 - 1.17*slide - .34*lift);
  plate.rotation.x = .18*Math.sin(Math.PI*slide) + .09*lift;
}
