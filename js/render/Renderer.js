import { updateSaturdayMist } from "./weather.js";
import { buildVelkhareth } from "./entities/velkhareth.js";
import { VelkharethPassage } from "./entities/velkharethPassage.js";
import { dressPizza } from "./entities/counter.js";
/**
 * Orquestador Three.js — sala modular, optimizado.
 */
import * as THREE from "three";
import { instanceStatic } from "./instances.js";
import { RenderQuality } from "./quality.js";
import { buildMaterials } from "./materials.js";
import { attachMeshHelpers } from "./mesh.js";
import { buildEntities, applyCustomer } from "./entities/index.js";
import { clearImpactShake, JUMPSCARE_DURATION, poseJumpscare, selectJumpscare } from "./entities/jumpscare.js";
import { seatCustomer, syncEntryQueue } from "./entities/customer.js";
import { setupLights } from "./lights.js";
import { updateFrame } from "./systems/frameUpdate.js";

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.t = 0;
    this.customer = null;
    this.doorLocked = true;
    this.freezerKnock = false;
    this.freezerOpen = false;
    this.ovenOn = true;
    this.flicker = 0;
    this.table6Stare = 0;
    this.lookingTable6 = false;
    this.hoverTable6 = false;
    this.hoverTarget = null;
    this.jumpscare = 0;
    this.pointerX = 0.5;
    this.pointerY = 0.5;
    this.lookEnabled = false;
    this.lookingBehind = false;
    this.yaw = 0;
    this.pitch = 0;
    this.customerPitch = 0;
    this.targetYaw = 0;
    this.targetPitch = 0;
    this.lookHoldX = 0;
    this.lookHoldY = 0;
    this.baseYaw = 0;
    this.targetBaseYaw = 0;
    this.freezerDoorAngle = 0;
    this.doorAngle = 0;
    this.interactables = [];

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a1119);
    this.scene.fog = new THREE.FogExp2(0x0a1119, 0.009);

    this.camera = new THREE.PerspectiveCamera(68, this.w / this.h, 0.05, 50);
    this.camera.position.set(0, 1.55, 0.2);
    this.camera.rotation.order = "YXZ";
    // Necesario para que hijos de la cámara (jumpscare) se rendericen
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
      stencil: false,
    });
    this.quality = new RenderQuality(this.renderer);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.canvas.addEventListener("webglcontextrestored", () => { this.quality.dirty = true; });

    this.mobileLook = window.matchMedia("(pointer: coarse), (max-width: 720px)");
    this.landscape = window.matchMedia("(orientation: landscape)");
    window.addEventListener("resize", () => this.resize());
    this.resize();
  }

  // El primer cuadro del menú no necesita las texturas ni los modelos del turno.
  prepareRoom() {
    if (this.roomReady) return;
    attachMeshHelpers(this);
    buildMaterials(this);
    buildEntities(this);

    // Convención legacy: +Z construido → voltear a -Z (Three mira -Z)
    this.root.children.forEach((obj) => {
      obj.position.z *= -1;
    });
    // Partículas con Z en el buffer (padre en 0) también hay que invertir
    if (this.dust?.geometry?.attributes?.position) {
      const p = this.dust.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, -p.getZ(i));
      p.needsUpdate = true;
    }
    setupLights(this);
    // Conservar la separación comedor/cocina para el descarte fuera de cámara.
    instanceStatic(this.root, [
      this.entryDoor, this.customerGroup, this.doorPivot, this.freezerGroup, this.ovenGroup,
      this.registerDrawer, this.coffee.cup, this.coffee.stream, this.coffeeReadyLight, ...Object.values(this.tables).map(t => t.flame),
    ], obj => Math.sign(obj.matrixWorld.elements[14]));
    instanceStatic(this.registerTray);
    instanceStatic(this.ovenGroup);
    instanceStatic(this.freezerGroup, [this.freezerDoorPivot]);
    // Dibujar las superficies grandes al final de los opacos. Los píxeles
    // tapados por muebles o clientes se descartan con la prueba de profundidad.
    for (const mesh of this.root.children) {
      if (mesh.material === this.mats.wall || mesh.material === this.mats.floor) mesh.renderOrder = 1;
    }
    this.roomReady = true;
  }

  isMobileLook() {
    return this.mobileLook.matches;
  }

  isLandscape() {
    return this.landscape.matches;
  }

  resize() {
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.camera.aspect = this.w / this.h;

    const mobile = this.isMobileLook();
    const landscape = mobile && this.isLandscape();

    if (landscape) {
      // Horizontal: zoom moderado; poca banda UI para no mirar tan arriba
      this.camera.fov = 64;
      const uiBand = Math.round(this.h * 0.08);
      // y > 0: baja el encuadre (menos “mirando al techo”)
      this.camera.setViewOffset(
        this.w,
        this.h + uiBand,
        0,
        Math.round(uiBand * 0.65),
        this.w,
        this.h,
      );
    } else {
      this.camera.clearViewOffset();
      // En móvil vertical el FOV horizontal se estrecha; abrimos para ver horno/congelador
      this.camera.fov = mobile ? 78 : 68;
    }

    this.camera.updateProjectionMatrix();
    this.quality.resize();
  }

  setEntryQueue(guests) {
    if (guests.length) this.prepareRoom();
    if (this.roomReady) syncEntryQueue(this, guests);
  }

  setCustomer(c, entering = false) {
    this.prepareRoom();
    applyCustomer(this, c, entering);
  }

  openRegister(clock) {
    const start = this.t;
    this.paymentClock = clock ?? (() => this.t - start);
  }

  resetRegister() {
    this.paymentClock = null;
    if (!this.registerDrawer) return;
    this.registerDrawer.position.z = 0;
    this.registerTray.visible = false;
  }

  startBaking(recipe) {
    this.prepareRoom();
    // La misma textura pasa del horno al mostrador sin volver a pintar la receta.
    dressPizza(this.counterPizza, recipe);
    this.ovenPizza.geometry = this.counterPizza.geometry;
    this.ovenPizza.visible = true;
    this.quality.dirty = true;
  }

  setPizzaReady(ready, recipe) {
    if (!this.roomReady) return;
    if (ready) dressPizza(this.counterPizza, recipe);
    this.ovenPizza.visible = false;
    this.pizzaSteam.visible = false;
    this.counterPizza.visible = this.pizzaBoard.visible = ready;
    if (!ready && this.hoverTarget === "pizza") this.hoverTarget = null;
    this.quality.dirty = true;
  }

  updatePizzaSteam(elapsed, remaining) {
    const steam = this.pizzaSteam;
    steam.visible = remaining > 0 && this.counterPizza.visible;
    if (!steam.visible) return;
    steam.material.opacity = .16 * Math.min(1, remaining / 1.5);
    const { position, color } = steam.geometry.attributes;
    const calzone = this.counterPizza.userData.recipe === "calzone";
    for (let i = 0; i < position.count; i++) {
      const column = i % 3;
      const phase = (i / position.count + elapsed * (.49 + .06 * column)) % 1;
      const wave = elapsed * 2.1 + column * 2.4 - phase * 6;
      const x = (column - 1) * .145 + (.012 + .04 * phase) * Math.sin(wave);
      const y = (calzone ? .085 : .05) + .37 * phase;
      position.setXYZ(i, x, y, .04 * Math.cos(wave + column));
      const strength = Math.sin(phase * Math.PI) * (1 - phase);
      color.setXYZ(i, strength, strength * .9, strength * .8);
    }
    position.needsUpdate = color.needsUpdate = true;
  }

  setTableGuest(table, guest) {
    this.prepareRoom();
    seatCustomer(this, table, guest);
    this.quality.dirty = true;
  }

  setLookingBehind(v) {
    this.lookingBehind = !!v;
    this.targetBaseYaw = this.lookingBehind ? Math.PI : 0;
    this.pointerX = 0.5;
    this.pointerY = 0.5;
    this.targetYaw = 0;
    this.targetPitch = 0;
    this.yaw = 0;
    this.pitch = 0;
  }

  toggleLookingBehind() {
    this.setLookingBehind(!this.lookingBehind);
    return this.lookingBehind;
  }

  setFreezerOpen(open) {
    this.freezerOpen = !!open;
  }

  setOvenOn(on) {
    this.ovenOn = !!on;
  }

  setLookHold(x = 0, y = 0) {
    this.lookHoldX = Math.max(-1, Math.min(1, x)) || 0;
    this.lookHoldY = Math.max(-1, Math.min(1, y)) || 0;
    if (this.lookHoldX || this.lookHoldY) this.lookEnabled = true;
  }

  clearLookHold() {
    this.lookHoldX = 0;
    this.lookHoldY = 0;
  }

  maxLookYaw() {
    if (this.isMobileLook()) {
      return this.lookingBehind ? 0.85 : 1.05;
    }
    return this.lookingBehind ? 0.8 : 0.55;
  }

  maxLookPitch() {
    return this.isMobileLook() ? 0.36 : 0.28;
  }

  setPointer(clientX, clientY, enabled, driveLook = true) {
    this.lookEnabled = enabled;
    this.pointerX = clientX / this.w;
    this.pointerY = clientY / this.h;
    if (enabled) this.pick(clientX, clientY);
    if (!enabled || !driveLook) return;
    if (this.lookHoldX || this.lookHoldY) return;
    const maxYaw = this.maxLookYaw();
    const maxPitch = this.maxLookPitch();
    this.targetYaw = (this.pointerX - 0.5) * 2 * maxYaw;
    this.targetPitch = (0.5 - this.pointerY) * 2 * maxPitch;
  }

  pick(clientX, clientY) {
    this.ndc.x = (clientX / this.w) * 2 - 1;
    this.ndc.y = -(clientY / this.h) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);
    const hit = hits.find(({ object }) => object !== this.counterPizza || object.visible);
    this.hoverTarget = hit?.object.userData.interactId ?? null;
    this.hoverTable6 = this.hoverTarget === "table6";
    this.lookingTable6 = this.hoverTable6 && !this.lookingBehind;
  }

  getHoverTarget() {
    return this.hoverTarget;
  }

  isOverTable6() {
    return this.hoverTable6 && !this.lookingBehind;
  }

  startShadow(behind) {
    this.prepareRoom();
    this.velkhareth ??= buildVelkhareth(this.camera);
    this.passage ??= new VelkharethPassage(this.root, this.velkhareth.uniforms.grain);
    this.passage.start(behind, Math.random() < .5 ? -1 : 1, Math.floor(Math.random()*3));
  }

  triggerJumpscare(trueForm = false) {
    this.passage?.clear();
    this.prepareRoom();
    selectJumpscare(this, trueForm);
    this.root.visible = false;
    this.jumpscare = JUMPSCARE_DURATION;
    poseJumpscare(this, 0);
    this._fogBeforeJump = this.scene.fog?.density ?? 0.009;
    this.scene.background.setHex(0x000000);
    // Fog a 0: el plano negro tapa la sala; densidades altas ocultaban al espectro
    if (this.scene.fog) {
      this.scene.fog.color.setHex(0x000000);
      this.scene.fog.density = 0;
    }
  }

  clearJumpscare() {
    clearImpactShake(this);
    this.root.visible = true;
    this.jumpscare = 0;
    this.trueForm = false;
    if (this.velkhareth) this.velkhareth.root.visible = false;
    if (this.jumpGroup) this.jumpGroup.visible = false;
    if (this.jumpVoid) this.jumpVoid.visible = false;
    if (this.jumpHands) this.jumpHands.visible = false;
    this.scene.background.setHex(0x0a1119);
    if (this.scene.fog) {
      this.scene.fog.color.setHex(0x0a1119);
      this.scene.fog.density = this._fogBeforeJump ?? 0.009;
    }
  }

  update(dt, state) {
    this.prepareRoom();
    return updateFrame(this, dt, state);
  }

  draw(state) {
    this.prepareRoom();
    const hour = state?.hourDecimal ?? 23;
    const saturday = state?.saturday && this.jumpscare <= 0;
    // Compilar antes del primer rugido para no perder la embestida inicial.
    if (saturday && !this.velkhareth) {
      this.velkhareth = buildVelkhareth(this.camera);
      this.renderer.compile(this.velkhareth.root, this.camera, this.scene);
    }
    updateSaturdayMist(this, saturday);
    if (this.jumpscare > 0) {
      this.scene.background.setHex(0x000000);
      if (this.scene.fog) {
        this.scene.fog.color.setHex(0x000000);
        this.scene.fog.density = 0;
      }
    } else {
      this.scene.fog.color.setHex(saturday ? 0x536877 : 0x0a1119);
      this.scene.fog.density = saturday ? .087 : hour >= 0 && hour < 5 ? .039 : .024;
    }
    this.renderer.toneMappingExposure = 1.28;
    this.renderer.render(this.scene, this.camera);
    this.quality.dirty = false;
  }
}
