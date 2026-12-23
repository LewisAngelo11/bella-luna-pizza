/** Exterior nocturno del menú. Comparte el contexto WebGL con la partida. */
import * as THREE from "three";
import { woodland } from "./woodland.js";
import { instanceStatic } from "../render/instances.js";
import { glow, texCanvas } from "../render/texUtils.js";
import { grain, noise, rainSheet, updateSaturdayMist } from "../render/weather.js";
import { asphaltTexture, glassTexture, moonTexture, signTexture, skyTexture } from "./exterior.js";

export const VERSION = "v0.10.0 · turno nocturno";

export class MenuScene {
  constructor(renderer, { dawn = false } = {}) {
    this.renderer = renderer;
    this.dawn = dawn;
    this.active = false;
    this.t = 0;
    this.flash = 0;
    this.pointerX = this.pointerY = 0.5;
    this.entering = false;
    this._enterAnim = null;
    this._box = new THREE.BoxGeometry(1, 1, 1);
    this._camFovBase = 46;

    this.scene = new THREE.Scene();
    this.scene.background = skyTexture(dawn);
    this.scene.fog = new THREE.FogExp2(0x142338, 0.009);
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 120);
    this._camBase = new THREE.Vector3();
    this._lookBase = new THREE.Vector3();
    this._look = new THREE.Vector3();
    this.root = new THREE.Group();
    this.scene.add(this.root, this.camera);
    this.root.rotation.y = -0.5;

    this._buildLights();
    this._buildGround();
    this._buildBuilding();
    this._buildProps();
    instanceStatic(this.root, [this.doorGlass, this.neonBoard]);
    if (!dawn) {
      this.moonMesh = this.plane(1, 1, new THREE.MeshBasicMaterial({
        map: moonTexture(), transparent: true, depthWrite: false, toneMapped: false, fog: false,
    }), 0, 0, -55, this.camera);
    this.moonMesh.renderOrder = -10;
    this.rain = rainSheet(this.camera, 0, 0, -1.8, 6, 1.7, 0.24);
    }

    this._onMove = e => {
      if (!this.active) return;
      this.pointerX = e.clientX / window.innerWidth;
      this.pointerY = e.clientY / window.innerHeight;
    };
    this._onResize = () => this.resize();
    window.addEventListener("pointermove", this._onMove, { passive: true });
    window.addEventListener("resize", this._onResize);
    this.resize();
  }

  box(w, h, d, mat, x, y, z, parent = this.root) {
    const m = new THREE.Mesh(this._box, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  plane(w, h, mat, x, y, z, parent = this.root) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  _buildLights() {
    this.stormHemi = new THREE.HemisphereLight(0x9fceff, 0x885044, 1.2);
    this.scene.add(this.stormHemi);
    const moon = new THREE.DirectionalLight(this.dawn ? 0xffdec1 : 0xb9dfff, 0.84);
    moon.position.set(-8, 11, 4);
    this.scene.add(moon);
    this.stormMoon = moon;
    this.neonLight = new THREE.PointLight(0xff3b1c, 9, 8);
    this.neonLight.position.set(0, 4.8, 4.67);
    this.root.add(this.neonLight);
    this.interiorLights = [];
    for (const x of [-3.2, 3.2]) {
      const light = new THREE.PointLight(0xff8c41, 5.8, 6);
      light.position.set(x, 1.52, 4.2);
      this.root.add(light);
      this.interiorLights.push(light);
    }
  }

  _buildGround() {
    const road = this.plane(26, 14, new THREE.MeshBasicMaterial({
      map: asphaltTexture(), toneMapped: false,
    }), 0, 0.01, 12);
    this.roadMaterial = road.material;
    road.rotation.x = -Math.PI / 2;
    const ground = this.plane(100, 85, new THREE.MeshBasicMaterial({ color: 0x0d111a }), 0, 0, 0);
    ground.rotation.x = -Math.PI / 2;
    if (this.dawn) {
      // Difuminar el límite del suelo contra el bosque detrás de la niebla.
      ground.material.alphaMap = texCanvas((ctx, w, h) => {
        const fade = ctx.createRadialGradient(w/2,h/2,w*.21,w/2,h/2,w*.49);
        fade.addColorStop(0, "#fff");
        fade.addColorStop(1, "#000");
        ctx.fillStyle = fade;
        ctx.fillRect(0,0,w,h);
      }, 64, 64);
      ground.material.alphaMap.colorSpace = THREE.NoColorSpace;
      ground.material.transparent = true;
      ground.renderOrder = -2;
    }
    this.trim = new THREE.MeshStandardMaterial({ color: 0x2d2227, roughness: 0.62 });
    const concrete = new THREE.MeshStandardMaterial({ color: 0x6a6363, roughness: 0.54 });
    for (let i = -5; i <= 5; i++) this.box(1.23, 0.13, 1.7, concrete, i * 1.25, 0.065, 4.18);
    this.pineWind = this.dawn ? null : new THREE.Vector2();
    this.root.add(woodland(this.pineWind));

    // Bordillos de hormigón por tramos, con una entrada para coches de seis metros.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 14; i++) {
        this.box(.24, .18, .99, concrete, side*13, .09, 5.5+i);
      }
      for (let i = 0; i < 6; i++) {
        this.box(.99, .18, .24, concrete, side*(7.4+i), .09, 5);
      }
      for (let i = 0; i < 10; i++) {
        this.box(.99, .18, .24, concrete, side*(3.5+i), .09, 19);
      }
    }
    const reflector = new THREE.MeshBasicMaterial({color:0xc68a44});
    for (let i = -4; i <= 4; i++) {
      if (i === 0) continue;
      const x = i*2.64;
      this.box(1.62,.13,.21,concrete,x,.075,5.78);
      for (const side of [-1,1]) this.box(.19,.055,.015,reflector,x+side*.59,.085,5.89);
    }
  }

  _buildBuilding() {
    const brick = texCanvas((ctx, w, h) => {
      ctx.fillStyle = "#412a29";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        for (let j = -1; j < 8; j++) {
          const x = j * 32 + (i % 2) * 16;
          ctx.fillStyle = 'rgb(' + (98 + Math.random() * 44) + ',54,46)';
          ctx.fillRect(x + 1, i * 16 + 1, 30, 14);
          ctx.fillStyle = "#ffa47750";
          ctx.fillRect(x + 1, i * 16 + 1, 30, 1);
        }
      }
      grain(ctx, w, h, 35);
    });
    brick.repeat.set(6, 2);
    const trim = this.trim;
    this.box(12, 4.25, 7, new THREE.MeshStandardMaterial({ map: brick }), 0, 2.12, 0);
    this.box(12.36, 0.28, 7.4, trim, 0, 4.29, 0);
    this.box(12.5, 0.12, 0.4, trim, 0, 4.43, 3.58);
    this.box(12, 0.36, 0.2, trim, 0, 0.26, 3.48);
    const windows = new THREE.MeshBasicMaterial({ map: glassTexture(), toneMapped: false });
    const door = new THREE.MeshBasicMaterial({ map: glassTexture(true), toneMapped: false });
    this.windowMaterials = [windows, door];
    this.windowGlows = [];
    for (const x of [-3.24, 0, 3.24]) {
      const w = x ? 3.54 : 1.6, h = x ? 2.03 : 2.78, y = x ? 1.89 : 1.51;
      this.box(w + 0.24, h + 0.22, 0.25, trim, x, y, 3.51);
      const pane = this.plane(w, h, x ? windows : door, x, y, 3.65);
      if (!x) this.doorGlass = pane;
      if (x) {
        this.box(3.68, 0.1, 0.3, trim, x, 0.84, 3.68);
        this.box(0.083, 2.03, 0.115, trim, x, y, 3.69);
      }
      this.box(w, 0.06, 0.11, trim, x, 2.46, 3.69);
      this.windowGlows.push(glow(this.root, 0xff5d19, 0.22, x, y, 3.8, w * 1.7, h * 1.7));
    }
    this.box(0.06, 0.65, 0.13, trim, 0.65, 1.38, 3.76);
    this.box(1.56, 0.08, 0.08, trim, 0, 1.12, 3.7);
    const open = texCanvas((ctx, w, h) => {
      ctx.fillStyle = "#0e161c";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#73fff4";
      ctx.shadowColor = "#22ffd5";
      ctx.shadowBlur = 10;
      ctx.textAlign = "center";
      ctx.font = "bold 44px sans-serif";
      ctx.fillText("ABIERTO", w / 2, 48);
    }, 256, 68);
    this.openSign = this.plane(1.03, 0.28, new THREE.MeshBasicMaterial({ map: open, toneMapped: false }), 0, 2.19, 3.71);

    this.box(6.1, 1.97, 0.22, trim, 0, 5.18, 3.53);
    this.neonBoard = this.plane(5.98, 1.87, new THREE.MeshBasicMaterial({
      map: signTexture(), toneMapped: false,
    }), 0, 5.18, 3.67);
    this.neonHalo = glow(this.root, 0xff2410, 0.19, 0, 5.18, 3.74, 9.4, 4.15);

    const red = new THREE.MeshStandardMaterial({ color: 0x9a1820 });
    const linen = new THREE.MeshStandardMaterial({ color: 0xe1be8f });
    const lamp = new THREE.MeshBasicMaterial({ color: 0xffd488, toneMapped: false });
    for (let i = 0; i < 21; i++) {
      const x = (i - 10) * 0.54;
      const stripe = i % 2 ? linen : red;
      this.box(0.54, 0.08, 1.3, stripe, x, 3.26, 4.07).rotation.x = 0.28;
      this.box(0.54, 0.2, 0.07, stripe, x, 2.99, 4.68);
      this.box(0.055, 0.07, 0.055, lamp, x, 2.88, 4.65);
    }
    for (const x of [-5.52, -1.2, 1.2, 5.52]) this.box(0.06, 2.84, 0.06, trim, x, 1.51, 4.51);
  }

  _buildProps() {
    const trim = this.trim;
    // Farol junto a la valla, detrás del bordillo.
    this.box(.095,3.65,.095,trim,8.46,1.825,4.54);
    this.box(.11,.085,.85,trim,8.46,3.65,4.93);
    this.box(.48,.14,.63,trim,8.46,3.58,5.36);
    this.box(.4,.08,.55,new THREE.MeshBasicMaterial({color:0xffe3a8}),8.46,3.47,5.36);
    glow(this.root,0xffb75b,.6,8.46,3.44,5.57,2.3,1.9);
    for (const x of [-5.3, 5.3]) {
      this.box(0.56, 0.45, 0.51, trim, x, 0.33, 4.07);
      const plant = new THREE.Mesh(new THREE.IcosahedronGeometry(0.39, 1),
        new THREE.MeshStandardMaterial({ color: 0x152b21, flatShading: true }));
      plant.position.set(x, 0.76, 4.07);
      this.root.add(plant);
    }
    for (const x of [-8.2, 7.8]) {
      this.box(0.16, 8.85, 0.16, trim, x, 4.3, 0.8);
      for (const y of [7.9, 8.45]) this.box(1.75, 0.09, 0.16, trim, x, y, 0.8);
    }
    for (const y of [7.98, 8.58]) {
      const cable = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-8.2, y, 0.8), new THREE.Vector3(-1.4, y - 3.1, 0.8),
        new THREE.Vector3(7.8, y, 0.8));
      this.root.add(new THREE.Mesh(new THREE.TubeGeometry(cable, 24, 0.022, 4), trim));
    }
    for (let i = 0; i < 16; i++) {
      this.box(0.12, 1.57, 0.15, trim, 6.1 + i * 0.55, 0.75, 2.7);
    }
    for (const y of [0.6, 1.43]) this.box(9, 0.09, 0.08, trim, 10.4, y, 2.7);
  }

  _syncMenuFraming() {
    const portrait = this.camera.aspect < 1;
    if (this.dawn) {
      this._camFovBase = portrait ? 64 : 48;
      this._camBase.set(-4.7, 1.67, portrait ? 17 : 15);
      this._lookBase.set(0, 2.45, 1);
      return;
    }
    this._camFovBase = portrait ? 56 : 46;
    this._camBase.set(-6.2, portrait ? 3.2 : 2.55, 11.4);
    this._lookBase.set(6, portrait ? 2.2 : 1.85, -0.5);
    const offset = portrait ? 6.4 : 6.8 + 3.1 * Math.min(2.5, this.camera.aspect);
    this.root.position.set(offset, 0, portrait ? -2.9 : -1.8);
  }

  setActive(on) {
    this.active = !!on;
    if (on && !this.entering) this.resetCamera();
  }

  resetCamera() {
    this._arrived = false;
    this.entering = false;
    this._enterAnim = null;
    this._syncMenuFraming();
    this.camera.fov = this._camFovBase;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this._camBase);
    this._look.copy(this._lookBase);
    this.camera.lookAt(this._look);
    this._placeMoon();
  }

  /**
   * Acercamiento cinematográfico a la puerta.
   * Resuelve la Promise al terminar (o de inmediato si ya está entrando).
   */
  playEnterAnimation(duration = 2.75) {
    if (this._enterAnim) {
      return new Promise((resolve) => {
        const prev = this._enterAnim.resolve;
        this._enterAnim.resolve = () => {
          prev?.();
          resolve();
        };
      });
    }

    this.root.updateMatrixWorld(true);
    const doorPos = new THREE.Vector3();
    if (this.doorGlass) this.doorGlass.getWorldPosition(doorPos);
    else doorPos.set(5.8, 1.35, 2.0);

    const outward = new THREE.Vector3(0, 0, 1).transformDirection(this.root.matrixWorld);
    outward.y = 0;
    if (outward.lengthSq() < 1e-6) outward.set(0, 0, 1);
    else outward.normalize();

    const toLook = doorPos.clone();
    toLook.y = 1.4;

    // Frente a la puerta, un poco más bajo (como caminar hacia ella)
    const toPos = doorPos.clone().addScaledVector(outward, 2.15);
    toPos.y = 1.48;

    // Punto intermedio: centra la fachada antes del close-up
    const midPos = this.camera.position.clone().lerp(toPos, 0.45);
    midPos.y = Math.max(midPos.y, 2.05);
    const midLook = this._look.clone().lerp(toLook, 0.55);

    return new Promise((resolve) => {
      this.entering = true;
      this._enterAnim = {
        t: 0,
        dur: duration,
        fromPos: this.camera.position.clone(),
        midPos,
        toPos,
        fromLook: this._look.clone(),
        midLook,
        toLook,
        fromFov: this.camera.fov,
        toFov: 36,
        resolve,
      };
    });
  }

  _easeInOutCubic(u) {
    return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  }

  _sampleEnterPath(u) {
    // Dos segmentos: panorama → puerta
    const a = this._enterAnim;
    if (u < 0.55) {
      const t = this._easeInOutCubic(u / 0.55);
      return {
        pos: a.fromPos.clone().lerp(a.midPos, t),
        look: a.fromLook.clone().lerp(a.midLook, t),
        fov: a.fromFov + (42 - a.fromFov) * t,
      };
    }
    const t = this._easeInOutCubic((u - 0.55) / 0.45);
    return {
      pos: a.midPos.clone().lerp(a.toPos, t),
      look: a.midLook.clone().lerp(a.toLook, t),
      fov: 42 + (a.toFov - 42) * t,
    };
  }

  _placeMoon() {
    if (!this.moonMesh) return;
    // Más lejos que pinos/montañas → queda detrás en el depth buffer
    const z = 55;
    const halfH = Math.tan((this.camera.fov * Math.PI) / 360) * z;
    const halfW = halfH * this.camera.aspect;
    const size = Math.min(halfW, halfH) * 0.91;
    this.moonMesh.position.set(halfW * 0.76, halfH * (this.camera.aspect < 1 ? 0.56 : 0.72), -z);
    this.moonMesh.scale.set(size, size, 1);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const sky = this.scene.background;
    sky.repeat.x = Math.min(1, this.camera.aspect * 9 / 16);
    sky.offset.x = (1 - sky.repeat.x) / 2;
    if (!this.entering) this.resetCamera();
  }

  update(dt) {
    if (!this.active) return;
    this.t += dt;
    if (this.pineWind) {
      const gust = .72 + .28*Math.sin(this.t*.61);
      const phase = this.t*1.38;
      this.pineWind.set(gust*Math.sin(phase), gust*Math.cos(phase));
    }
    const flash = this.flash;
    this.stormHemi.intensity = 1.2 + flash*2.2;
    this.stormMoon.intensity = .84 + flash*5;
    this.roadMaterial.color.setRGB(1+flash*2, 1+flash*2.8, 1+flash*4);
    this.scene.backgroundIntensity = 1 + flash*2.5;

    if (this.entering && this._enterAnim) {
      const anim = this._enterAnim;
      anim.t += dt;
      const u = Math.min(1, anim.t / anim.dur);
      const sample = this._sampleEnterPath(u);
      this.camera.position.copy(sample.pos);
      this._look.copy(sample.look);
      this.camera.fov = sample.fov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this._look);

      if (u >= 1) {
        const done = anim.resolve;
        this._enterAnim = null;
        this.entering = false;
        this._arrived = true;
        done?.();
      }
    } else if (!this._arrived) {
      // Parallax sutil con el ratón
      const tx = this._camBase.x + (this.pointerX - 0.5) * 1.35;
      const ty = this._camBase.y + (0.5 - this.pointerY) * 0.55;
      const k = Math.min(1, dt * 2.5);
      this.camera.position.x += (tx - this.camera.position.x) * k;
      this.camera.position.y += (ty - this.camera.position.y) * k;
      this._look.x = this._lookBase.x + (this.pointerX - 0.5) * 0.45;
      this._look.y = this._lookBase.y + (0.5 - this.pointerY) * 0.28;
      this.camera.lookAt(this._look);
    }

    const pulse = 0.95 + 0.045 * noise(this.t * 3, 0) - (noise(this.t * 6, 8) > 0.86 ? 0.56 : 0);
    this.neonBoard.material.color.setScalar(pulse);
    this.neonLight.intensity = 9 * pulse;
    this.neonHalo.material.opacity = 0.19 * pulse;
    this.rain?.offset.set(this.t * 0.14, this.t * 0.58);
  }

  draw(saturday = false) {
    if (!this.active) return;
    this.scene.fog.color.setHex(this.dawn ? 0x697f90 : saturday ? 0x526579 : 0x142338);
    this.scene.fog.density = saturday ? .026 : .009;
    updateSaturdayMist(this, saturday, true);
    this.renderer.toneMappingExposure = 1.38;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.active = false;
    window.removeEventListener("pointermove", this._onMove);
    window.removeEventListener("resize", this._onResize);
  }
}
