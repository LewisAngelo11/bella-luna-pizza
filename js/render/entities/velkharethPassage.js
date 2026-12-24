import * as THREE from "three";
import { apparitionSmoke } from "./velkharethShadow.js";

// En coordenadas de la sala ya montada. Cada recorrido cruza el pasillo
// a otra profundidad y se curva hacia el jugador a mitad de camino.
const dining = [[-3.9,-2.3], [-5.6,-4.2], [-8.7,-6.3]];
const kitchen = [[3.1,2.55], [4.15,3.2], [3.6,3.95]];
const shakeTime = .46;
const trailEnd = 1.23;
const lowLight = .2;
const recoveryTime = 1.5;
const { smoothstep, lerp } = THREE.MathUtils;

// Tres volúmenes con la misma malla y la textura de turbulencia del demonio.
// La estela recorre la misma curva unos instantes después del núcleo.
export class VelkharethPassage {
  constructor(root, grain) {
    this.group = new THREE.Group();
    root.add(this.group);
    this.probe = new THREE.Vector3();
    const geometry = new THREE.SphereGeometry(1, 40, 36);
    for (let i = 0; i < 3; i++) {
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, toneMapped: false,
        uniforms: { grain, drift: { value: 0 }, strength: { value: 0 }, wake: { value: i*.5 } },
        vertexShader: `
          varying vec3 surface, normalView, eye;
          uniform float drift, wake;
          void main() {
            surface = position;
            normalView = normalMatrix * normal;
            vec3 p = position;
            float y = p.y;
            p.x += .28*y+.074*sin(5.*y+drift*6.)-.23*y*y;
            p.y += wake*(.14*sin(4.*p.x+drift*6.+y)+.09*sin(6.*y+drift*4.));
            p.z += .1*sin(4.*y-6.*drift+wake*3.);
            vec4 view = modelViewMatrix*vec4(p,1.);
            eye = -view.xyz;
            gl_Position = projectionMatrix*view;
          }`,
        fragmentShader: `
          ${apparitionSmoke}
          varying vec3 surface, normalView, eye;
          uniform float strength, wake;
          void main() {
            // Al alejarse del núcleo, los remolinos se alargan con el cruce.
            vec2 q = surface.xy*vec2(1.32-.56*wake,1.93)+surface.z*.22+vec2(drift*.69,wake);
            vec3 f = eddy(q,.64);
            float rim = dot(normalize(normalView),normalize(eye));
            float y = surface.y+.085*f.g;
            float shoulders = exp(-14.*(y-.24)*(y-.24));
            float skull = exp(-55.*(y-.68)*(y-.68));
            float reach = .33+.31*shoulders-.14*smoothstep(.33,.56,y)+.082*skull;
            float x = surface.x-.11*skull+.09*f.b;
            float outline = min(reach-abs(x),.786-y);
            float edge = max(outline,smokeCrest(x,(y-.54)*2.9));
            float core = smoothstep(.0,.25,outline);
            vec4 smoke = blackSmoke(q,f,edge+.26*wake,core,sqrt(wake));
            smoke.a *= strength*smoothstep(.06,.56,rim);
            smoke.a *= 1.-smoothstep(.63,.98,abs(surface.x)+.09*f.b);
            smoke.a *= 1.-smoothstep(.68,1.,abs(y)+.12*f.r);
            gl_FragColor = smoke;
          }`,
      });
      const body = new THREE.Mesh(geometry, material);
      body.renderOrder = 4-i;
      body.frustumCulled = false;
      this.group.add(body);
    }
    this.clear();
  }

  clear() {
    this.group.visible = false;
    this.shake = 0;
    this.lightFactor = 1;
  }

  // La corriente tarda en volver incluso cuando la última estela ya se disipó.
  updateLight(reducedMotion) {
    const elapsed = this.age - this.duration * trailEnd;
    if (elapsed <= 0) {
      this.lightFactor = lerp(this.startLight, lowLight, smoothstep(this.age, 0, this.duration * .18));
      return;
    }
    // Un solo amago al encenderse, distinto del parpadeo que exige cerrar los ojos.
    const pulse = reducedMotion ? 0 : smoothstep(elapsed, 0, .12) - smoothstep(elapsed, .12, .3);
    this.lightFactor = lerp(lowLight, 1, smoothstep(elapsed, 0, recoveryTime)) + .12 * pulse;
  }

  start(behind, direction, lane, duration = .55 + Math.random()*.52) {
    this.path = (behind ? kitchen : dining)[lane];
    this.direction = direction;
    this.duration = duration;
    this.startLight = this.lightFactor;
    this.age = 0;
    this.seen = false;
    for (const body of this.group.children) body.rotation.y = direction < 0 ? Math.PI : 0;
    this.group.visible = true;
  }

  // Se comprueba el encuadre real, incluso a medio giro o en móvil vertical.
  inView(camera, body) {
    camera.updateMatrixWorld();
    for (const y of [1.8, 2.35, 1.2]) {
      const p = this.probe.copy(body.position);
      p.y = y;
      p.project(camera);
      if (Math.abs(p.x) < .98 && Math.abs(p.y) < .95 && Math.abs(p.z) < 1) return true;
    }
    return false;
  }

  update(dt, camera, eyesOpen, reducedMotion) {
    let impact = 0;
    if (this.group.visible || this.lightFactor < 1) {
      this.age += dt;
      this.updateLight(reducedMotion);
    }
    if (this.group.visible) {
      const [edge, center] = this.path;
      for (const [i, body] of this.group.children.entries()) {
        // Mantener la longitud de la estela independientemente de la velocidad.
        const t = this.age/this.duration-i*.115;
        body.visible = t > 0 && t < 1;
        if (!body.visible) continue;
        const bend = Math.sin(Math.PI*t);
        body.position.set(this.direction*(t-.5)*10.5, 1.51+.15*Math.sin(8*t), lerp(edge,center,bend));
        body.scale.set(1.25+i*.95, 1.79-.24*i, .91-.14*i);
        const u = body.material.uniforms;
        u.drift.value = t*1.8+edge;
        u.strength.value = .68**i*smoothstep(t,0,.14)*(1-smoothstep(t,.83,1));
        if (!i && !this.seen && eyesOpen && u.strength.value > .35 && this.inView(camera,body)) {
          this.seen = true;
          this.shake = shakeTime;
          impact = -this.direction * Math.sign(center);
        }
      }
      if (this.age >= this.duration * trailEnd) this.group.visible = false;
    }
    // El controlador de mirada ya ha reconstruido la pose base de este cuadro.
    if (this.shake > 0) {
      const t = shakeTime-this.shake;
      const a = reducedMotion ? 0 : .096*(this.shake/shakeTime)**2;
      camera.rotation.x += a*(.74*Math.cos(71*t)+.26*Math.cos(123*t));
      camera.rotation.y += a*this.direction*Math.sin(94*t+1.13);
      this.shake = Math.max(0,this.shake-dt);
    }
    return impact;
  }
}
