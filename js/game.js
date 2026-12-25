import { showEnding } from "./ending.js";
import { SHADOW_RISE, SHADOW_SINK, SHADOW_EXIT } from "./render/entities/counterShadow.js";
import { turnPage } from "./pageTurn.js";
import { advanceArrival, advanceQueue, advanceDeparture } from "./render/entities/walk.js";
import {
  RULES,
  SATURDAY_RULES,
  createCustomerPicker,
  ruleAtService,
  pizzaRecipe,
  orderPrice,
  nightPressure,
  readCampaign,
  witchingHour,
  ACTIONS,
  DEATHS,
} from "./rules.js";
import { prepareCoffee, coffeeSeconds, syncCoffeeSound } from "./coffee.js";
import { Renderer } from "./renderer.js";
import { AudioEngine } from "./audio.js";
import { OrderVoice } from "./orderVoice.js";
import { MenuScene, VERSION as MENU_VERSION } from "./menu/MenuScene.js";
import {
  DEV_MENU_URL,
  PREVIEW_EVENTS,
  resolvePreviewCustomer,
  listPreviewCustomerIds,
} from "./devPreview.js";

const PIZZA_SECONDS = 12;
const HOT_PIZZA_SECONDS = 20;
const ORDER_TABLES = [4, 1, 2];
const THURSDAY_PREVIEW_START = 27 * 60; // 03:00 del día siguiente
const FRIDAY_PREVIEW_START = 26 * 60; // 02:00 del día siguiente
const VELKHARETH_START = 27 * 60; // 03:00 del día siguiente
const CLOSE = 30 * 60;
const EXTREME_BREAK = 2;
const COUNTER_WAIT_SECONDS = 3;
const SHADOW_ON_REOPEN_CHANCE = .3;
const GROWL_START = .22;

const JUMPSCARE_KEY = "bella-luna-jumpscare";

function formatShiftTime(totalMinutes) {
  const minute = Math.floor(totalMinutes) % (24 * 60);
  const hours = String(Math.floor(minute / 60)).padStart(2, "0");
  const minutes = String(minute % 60).padStart(2, "0");
  return `${hours}:${minutes}`;
}

const LUNA_NOTES = [
  // Noche 1 — Lunes
  [
    "¡Bienvenido a Bella Luna Pizza!\n\nNormalmente tenemos bastante trabajo durante la primera hora, pero después las noches suelen ser bastante tranquilas.",
    "Te dejé un reglamento en el mostrador. Sé que algunas indicaciones pueden parecer un poco peculiares, pero son parte de las políticas del establecimiento.",
    "Puedes prepararte café cuando quieras.\n\nEspero que disfrutes tu primera noche.",
  ],
  // Noche 2 — Martes
  [
    "Espero que tu primera noche haya sido agradable.\n\nComo habrás notado, no es un trabajo demasiado complicado. Una vez que se marchan los primeros clientes, tendrás bastante tiempo para ti.",
    "Por cierto, el local es bastante antiguo. A veces hace ruidos un tanto desagradables, especialmente cuando no hay nadie en el comedor.",
    "No les des demasiada importancia.",
  ],
  // Noche 3 — Miércoles
  [
    "Espero que hayas podido descansar.\n\nQuería preguntarte algunas cosas sobre el turno de anoche, pero creo que será mejor hablarlo en otro momento.",
    "Por ahora, me gustaría que siguieras respetando el reglamento, incluso aquellas indicaciones que todavía no tengan sentido para ti.",
    "No todas están ahí por cuestiones de higiene o mantenimiento.\n\nCuídate.",
  ],
  // Noche 4 — Jueves
  [
    "He estado pensando mucho en estas últimas noches.\n\nSé que probablemente tengas algunas preguntas y entiendo perfectamente que quieras hacerlas.",
    "Hay una razón por la que me cuesta tanto encontrar a alguien que cubra este turno.",
    "Por favor, procura mantenerte ocupado durante la madrugada. No quiero que pases demasiado tiempo prestando atención a lo que sucede a tu alrededor.\n\nMañana será tu último turno.",
  ],
  // Noche 5 — Viernes
  [
    "Por fin llegamos al viernes.\n\nTe agradezco mucho que hayas decidido quedarte hasta hoy. Sé que no era exactamente el trabajo que esperabas cuando te contraté.",
    "Me habría gustado que conocieras Bella Luna en otras circunstancias. Hace tiempo era un lugar bastante agradable.",
    "No te preocupes por dejar todo perfecto esta noche. Cuando sean las seis, recoge tus cosas y vuelve a casa.\n\nYo me encargaré del resto.\n\nGracias por todo.",
  ],
  // Noche 6 — Sábado (turno extraordinario)
  [
    "Lamento tener que pedirte que regreses.",
    "<u>Lee nuevamente el reglamento.</u> Añadí tres reglas al final.",
    "No solemos abrir los sábados por la noche, pero las cosas no han ido demasiado bien últimamente y tenemos algunos pagos pendientes. Espero que con esta noche sea suficiente.\n\nNo hemos anunciado nuestra apertura, así que no esperes demasiados clientes habituales.",
    "Cuando pasé por el local, me sorprendió lo mucho que había bajado la temperatura. También había bastante niebla, incluso dentro del establecimiento. No recuerdo que haya hecho tanto frío en esta época del año.",
    "Escúchame bien. Esta noche necesito que respetes el reglamento al pie de la letra. No importa lo que hayas aprendido durante los últimos cinco días.\n\nHay una razón por la que nunca abrimos los sábados. Si una sombra llega al mostrador, espera a ver sus ojos. Si el rojo cambia a blanco, recházala. Si se mantienen rojos, dale pan de ajo.\n\nTe dejé café de sobra. Espero que no lo necesites todo.\n\nA las seis, quiero que estés fuera del local.",
  ],
];

export class Game {
  constructor(preview = null) {
    this.night = 1;
    this.campaignComplete = false;
    try {
      const progress = readCampaign(localStorage.getItem("bella-luna-night"));
      this.night = progress.night;
      this.campaignComplete = progress.complete;
    } catch {}
    this.canvas = document.getElementById("game");
    this.renderer = new Renderer(this.canvas);
    this.menuScene = new MenuScene(this.renderer.renderer);
    this.quality = this.renderer.quality;
    const qualitySelect = document.getElementById("quality");
    qualitySelect.value = this.quality.mode;
    qualitySelect.onchange = () => {
      this.quality.setMode(qualitySelect.value);
      try { localStorage.setItem("bella-luna-quality", this.quality.mode); } catch {}
    };
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.orderVoice.stop();
        syncCoffeeSound(this.audio, 0);
        this.audio.stopCounterSound();
      } else if (this.playing && !this.paused) {
        this.resumeCounterGrowl();
      }
      this.lastTs = 0;
      this.quality.reset();
      this.quality.dirty = true;
    });
    this.audio = new AudioEngine();
    this.orderVoice = new OrderVoice(this.audio);

    const ver = document.getElementById("menu-version");
    if (ver) ver.textContent = MENU_VERSION;

    this.devPreview = false;
    this.previewVoice = false;
    this._previewIds = [];
    this._previewIndex = 0;
    this.playing = false;
    this.timeMinutes = 22 * 60; // 22:00
    this.fear = 0; // 0 = sane, 100 = break
    this.doorLocked = true;
    this.doorAutoNextIn = 0;
    this.freezerOpen = false;
    this.freezerKnock = false;
    this.freezerKnockTimer = 0;
    this.freezerAutoPhase = null; // null | "grace" | "must_close"
    this.freezerAutoTimer = 0;
    this.freezerAutoCloseIn = -1;
    this.freezerAutoNextIn = 0;
    this.ovenOn = true;
    this.ovenOffDeadline = 0;
    this.ovenEventTimer = 0;
    this.lookingTable6 = false;
    this.table6Timer = 0;
    this.flickerIntensity = 0;
    this.flickerTimer = 0;
    this.eyesClosed = false;
    this.eyesClosedNeeded = false;
    this.currentCustomer = null;
    this.customerAttendTimer = 0;
    this.customerAttendTicks = 0;
    this.customerQueueTimer = 8;
    this.phoneActive = false;
    this.phoneRings = 0;
    this.phoneTimer = 0;
    this.phoneNextIn = 45;
    this.eventCooldown = 0;
    this.warnBanner = { timer: 0, zone: null, eventId: null };
    this.warnQueue = [];
    this.infoBannerTimer = 0;
    this.infoBannerKind = null; // "view" | "info"
    this.resetPizzaOrders();
    this.servedCount = 0;
    this.refusedCount = 0;
    this.hoverTable6 = false;
    this.lastTs = 0;
    this.coffeeCooldown = 0;
    this.coffeeReadyAnnounced = true;

    this.briefingOnly = false;
    this.paused = false;
    this.bindUI();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);

    if (preview?.kind === "thursday") {
      this.startDevPhase(4);
    } else if (preview?.kind === "friday") {
      this.startDevPhase(5);
    } else if (preview?.kind === "velkhareth" || preview?.kind === "shadows") {
      this.startDevPhase(6, preview.kind === "shadows");
    } else if (preview?.kind === "customer") {
      this.startDevCustomerPreview(preview.id, preview.eventId);
    } else {
      this.showScreen("menu");
      this._bindMenuAmbienceUnlock();
      // En navegadores sin periodos de inactividad, la primera carta prepara la sala.
      window.requestIdleCallback?.(() => this.renderer.prepareRoom());
    }
    this.populateRules();
  }

  startDevPhase(night, manual = false) {
    this.devPhase = true;
    this.manualShadows = manual;
    this.night = night;
    this.syncJumpscareOption();
    if (night === 6) this.addShadowPreviewControls();
    document.getElementById("btn-restart").onclick = () => location.reload();
    this._bindMenuAmbienceUnlock();
    this.startShift();
  }

  addShadowPreviewControls() {
    const button = document.createElement("button");
    button.textContent = "Sombra [V]";
    button.onclick = () => this.testShadow();
    const redEyes = document.createElement("button");
    redEyes.className = "btn small";
    redEyes.textContent = "Ojos rojos fijos";
    redEyes.onclick = () => this.testCounterShadow();
    const flashingEyes = document.createElement("button");
    flashingEyes.className = "btn small";
    flashingEyes.textContent = "Ojos rojo y blanco";
    flashingEyes.onclick = () => this.testCounterShadow(true);
    const controls = document.createElement("div");
    controls.className = "dev-shadow";
    button.className = "btn small";
    controls.append(button, redEyes, flashingEyes);
    document.querySelector(".clock-wrap").append(controls);
  }

  testShadow() {
    if (!this.devPhase || !this.playing || this.paused || !this.inVelkharethPhase()) return;
    if (this.flickerIntensity > 0 || this.shadowActive) return;
    this.audio.resume();
    this.renderer.startShadow(this.isLookingBehind());
    this.shadowIn = this.nextShadowDelay();
  }

  testCounterShadow(whiteEyes = false) {
    if (!this.devPhase || !this.playing || this.paused || !this.inVelkharethPhase() || this.counterShadow) return;
    this.audio.resume();
    this.counterShadowPreviewWhiteEyes = whiteEyes;
    this.counterShadowIn = 0;
  }

  /** Solo localhost: spawnea cliente sin reloj ni eventos. */
  startDevCustomerPreview(id, eventId) {
    const customer = resolvePreviewCustomer(id, eventId);
    if (!customer) {
      console.warn(`[devPreview] no se pudo resolver id="${id}"`);
      this.showScreen("menu");
      this._bindMenuAmbienceUnlock();
      return;
    }

    this.devPreview = true;
    this.playing = true;
    this.paused = false;
    this.fear = 0;
    this.doorLocked = true;
    this.freezerOpen = false;
    this.freezerKnock = false;
    this.ovenOn = true;
    this.flickerIntensity = 0;
    this.eyesClosed = false;
    this.currentCustomer = null;
    this.phoneActive = false;
    this.customerAttendTimer = 0;
    this.customerAttendTicks = 0;

    this.renderer.setLookingBehind(false);
    this.syncBehindControls(false);
    this.renderer.setFreezerOpen(false);
    this.renderer.setOvenOn(true);
    document.getElementById("eyes-closed").classList.add("hidden");
    document.getElementById("rules-panel").classList.remove("open");
    this.hidePhone();
    this.hideWarningBanner();
    this.hideInfoBanner();
    this.updateFearUI();
    this.showScreen("hud");

    this.applyDevPreviewCustomer(customer);
    this._bindDevPreviewKeys();
  }

  applyDevPreviewCustomer(customer) {
    this._previewIds = listPreviewCustomerIds(customer.eventId);
    this._previewIndex = this._previewIds.indexOf(customer.id);
    this.timeMinutes = (customer.eventId === "pineapple_after" ? 24 : 23) * 60 + 30;
    this.updateClockUI();
    this.renderer.setLookingBehind(false);
    this.syncBehindControls(false);
    this.currentCustomer = customer;
    this.renderer.setCustomer(customer);
    this.showCustomerUI(customer);
    this.showInfo(`Vista previa · ${customer.id}`, 3.5);
    const status = document.getElementById("shift-status");
    if (status) status.textContent = "DEV PREVIEW";
    const note = document.getElementById("ambient-note");
    if (note) note.textContent = this._previewIds.length === 1
      ? "Diálogo exclusivo · Esc Salir"
      : "← / → Cambiar de cliente · Esc Salir";
  }

  cycleDevPreview(dir = 1) {
    if (!this.devPreview || this._previewIds.length < 2) return;
    const n = this._previewIds.length;
    this._previewIndex = (this._previewIndex + dir + n) % n;
    const id = this._previewIds[this._previewIndex];
    const customer = resolvePreviewCustomer(id, this.currentCustomer.eventId);
    if (customer) this.applyDevPreviewCustomer(customer);
  }

  _bindDevPreviewKeys() {
    if (this._previewKeysBound) return;
    this._previewKeysBound = true;
    window.addEventListener("keydown", (e) => {
      if (!this.devPreview || e.target.tagName === "SELECT") return;
      if (e.key === "]" || e.key === "ArrowRight") {
        e.preventDefault();
        this.cycleDevPreview(1);
      } else if (e.key === "[" || e.key === "ArrowLeft") {
        e.preventDefault();
        this.cycleDevPreview(-1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        this.quitToMenu();
      }
    });
  }

  /** Ambientación nocturna también en menú (requiere gesto del usuario). */
  async ensureAmbience() {
    await this.audio.init();
    this.audio.resume();
    this.audio.startAmbience();
  }

  _bindMenuAmbienceUnlock() {
    const unlock = () => {
      this.ensureAmbience();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
  }

  populateRules() {
    const rules = this.night === 6 ? SATURDAY_RULES : RULES;
    const items = rules.map(rule => `<li>${rule.text}</li>`).join("");
    document.getElementById("rules-mini").innerHTML = items;
    document.getElementById("rules-list").innerHTML = items;
  }

  get jumpscareEnabled() {
    return this.night === 6 || this.jumpscarePreference;
  }

  syncJumpscareOption() {
    const locked = this.night === 6;
    document.getElementById("scare-lock").hidden = !locked;
    for (const control of document.querySelectorAll('input[name="jumpscare"]')) {
      control.checked = this.jumpscareEnabled;
      control.disabled = locked;
    }
  }

  bindJumpscareOption() {
    const switches = document.querySelectorAll('input[name="jumpscare"]');
    this.jumpscarePreference = true;
    try { this.jumpscarePreference = localStorage.getItem(JUMPSCARE_KEY) !== "off"; } catch {}

    const lock = document.getElementById("scare-lock");
    lock.onclick = () => lock.focus();
    lock.onkeydown = event => { if (event.key === "Escape") lock.blur(); };
    this.syncJumpscareOption();
    for (const control of switches) {
      control.onchange = () => {
        if (this.night === 6) return this.syncJumpscareOption();
        this.jumpscarePreference = control.checked;
        this.syncJumpscareOption();
        try { localStorage.setItem(JUMPSCARE_KEY, control.checked ? "on" : "off"); } catch {}
        if (this.playing) {
          if (!control.checked) this.practiceShift = true;
          this.updateShiftNight();
          if (control.checked) AudioEngine.prepareJumpscare();
        }
        if (document.getElementById("screen-menu").classList.contains("active")) this.updateMenuNight();
      };
    }
  }

  bindUI() {
    this.bindJumpscareOption();
    document.addEventListener("paperflip", () => this.ensureAmbience().then(() => this.audio.paperFlip()));
    this.bindWeekActions();
    document.getElementById("btn-rules-preview").onclick = () => this.showInstructions();
    document.getElementById("btn-letter-next").onclick = () => this.turnDocument("intro");
    document.getElementById("btn-intro-next").onclick = () => {
      if (this.briefingOnly) {
        this.showScreen("menu");
        return;
      }
      this.updateRulesButtons();
      this.turnDocument("rules");
    };
    document.getElementById("btn-close-rules").onclick = () => {
      if (this.paused) {
        document.getElementById("screen-rules").classList.remove("active");
        document.getElementById("screen-hud").classList.add("active");
        document.getElementById("screen-pause").classList.add("active");
        return;
      }
      if (this.playing) {
        this.showScreen("hud");
        return;
      }
      if (this.briefingOnly) {
        this.showScreen("menu");
        return;
      }
      turnPage(document.querySelector(".rules-paper"));
      this.startShift();
    };
    document.getElementById("btn-rules-back-menu").onclick = () => this.showScreen("menu");
    document.getElementById("btn-restart").onclick = () => this.beginBriefing(false);
    document.getElementById("btn-menu").onclick = () => {
      this.playing = false;
      this.paused = false;
      this.devPreview = false;
      this.renderer.setCustomer(null);
      this.hideCustomerPanel();
      this.ensureAmbience();
      this.showScreen("menu");
    };

    document.getElementById("btn-pause").onclick = () => this.pauseGame();
    document.getElementById("btn-resume").onclick = () => this.resumeGame();
    document.getElementById("btn-pause-quit").onclick = () => this.quitToMenu();
    document.getElementById("btn-pause-rules").onclick = () => this.openRulesFromPause();

    document.getElementById("btn-toggle-rules").onclick = () => this.toggleRulesPanel();
    document.getElementById("btn-check-freezer").onclick = () => this.checkFreezer();
    document.getElementById("btn-toggle-oven").onclick = () => this.toggleOven();
    document.getElementById("btn-lock-door").onclick = () => this.toggleDoor();
    document.getElementById("btn-look-back").onclick = () => this.turnAround();
    document.getElementById("btn-mobile-turn").onclick = () => this.turnAround();
    this.bindEyesHold(document.getElementById("btn-close-eyes"));
    this.bindEyesHold(document.getElementById("btn-mobile-eyes"));

    document.querySelectorAll("[data-phone]").forEach((btn) => {
      btn.onclick = () => this.handlePhone(btn.dataset.phone);
    });

    window.addEventListener("keydown", (e) => {
      if (this.devPreview || this.endingActive) return;
      if (e.code === "Escape") {
        if (document.getElementById("reset-week").open) return;
        e.preventDefault();
        if (this.paused) this.resumeGame();
        else if (this.playing) this.pauseGame();
        return;
      }
      if (!this.playing || this.paused) return;
      if (this.devPhase && e.code === "KeyV" && !e.repeat) this.testShadow();
      if (this.devPhase && e.code === "KeyB" && !e.repeat) this.testCounterShadow(e.shiftKey);
      if (e.code === "KeyR") this.toggleRulesPanel();
      if (e.code === "KeyF" && !this.isLookingBehind()) this.checkFreezer();
      if (e.code === "KeyC" && !this.isLookingBehind()) this.useCoffee();
      if (e.code === "KeyH" && this.isLookingBehind()) this.toggleOven();
      if (e.code === "KeyD" && this.isLookingBehind()) this.toggleDoor();
      if (e.code === "Space") {
        e.preventDefault();
        this.setEyesClosed(true);
      }
    });
    window.addEventListener("keyup", (e) => {
      if (this.devPreview) return;
      if (e.code === "Space") this.setEyesClosed(false);
    });

    // Look suave (desktop) + tap/click en el mundo 3D
    window.addEventListener("mousemove", (e) => this.onPointer(e, false));
    this.bindCanvasInteract();
    this.canvas.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      this.turnAround();
    });

    this.bindLookPad();
  }

  turnAround() {
    if (!this.playing || this.paused) return;
    const behind = this.renderer.toggleLookingBehind();
    this.syncBehindControls(behind);
    this.audio.click();
    this.showViewInfo(behind ? "Vista a la cocina." : "Vista al comedor.");
  }

  bindEyesHold(el) {
    if (!el) return;
    const on = (e) => {
      e.preventDefault();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      this.setEyesClosed(true);
    };
    const off = () => this.setEyesClosed(false);
    el.addEventListener("pointerdown", on);
    el.addEventListener("pointerup", off);
    el.addEventListener("pointercancel", off);
    el.addEventListener("lostpointercapture", off);
  }

  /** Tap corto en el canvas = interactuar con objetos 3D (móvil y desktop). */
  bindCanvasInteract() {
    let ptr = null;
    this.canvas.addEventListener("pointerdown", (e) => {
      if (e.button === 2) return;
      ptr = { x: e.clientX, y: e.clientY, t: performance.now() };
      this.onPointer(e, false);
    });
    this.canvas.addEventListener("pointerup", (e) => {
      if (e.button === 2 || !ptr) return;
      const dx = e.clientX - ptr.x;
      const dy = e.clientY - ptr.y;
      const dt = performance.now() - ptr.t;
      ptr = null;
      if (dx * dx + dy * dy > 400 || dt > 500) return;
      this.onPointer(e, true);
    });
    this.canvas.addEventListener("pointercancel", () => {
      ptr = null;
    });
  }

  openRulesFromPause() {
    if (!this.paused) return;
    this.audio?.click?.();
    this.updateRulesButtons();
    document.getElementById("screen-pause").classList.remove("active");
    document.getElementById("screen-hud").classList.remove("active");
    document.getElementById("screen-rules").classList.add("active");
    document.querySelector("#screen-rules .document-scroll").scrollTop = 0;
    this.ensureAmbience().then(() => this.audio?.paperFlip?.());
  }

  /** En touch/móvil, el look lo llevan las flechas (el ratón en desktop sigue igual). */
  prefersButtonLook() {
    return window.matchMedia("(pointer: coarse)").matches;
  }

  bindLookPad() {
    const pad = document.getElementById("look-pad");
    if (!pad) return;

    const clear = () => this.renderer?.clearLookHold();

    pad.querySelectorAll("[data-look-x]").forEach((btn) => {
      const apply = (e) => {
        if (!this.playing || this.paused) return;
        e.preventDefault();
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
        const x = Number(btn.dataset.lookX) || 0;
        const y = Number(btn.dataset.lookY) || 0;
        this.renderer.setLookHold(x, y);
      };
      btn.addEventListener("pointerdown", apply);
      btn.addEventListener("pointerup", clear);
      btn.addEventListener("pointercancel", clear);
      btn.addEventListener("lostpointercapture", clear);
    });

    window.addEventListener("blur", clear);
    window.addEventListener("resize", () => this.syncLookPadLift());
    window.visualViewport?.addEventListener("resize", () => this.syncLookPadLift());
  }

  /** En teléfono real el card cubre las flechas: subirlas justo encima del dock. */
  syncLookPadLift() {
    const pad = document.getElementById("look-pad");
    const dock = document.querySelector(".hud-dock");
    if (!pad || !dock) return;

    const customerOpen = !document.getElementById("customer-panel")?.classList.contains("hidden");
    const phoneOpen = !document.getElementById("phone-ui")?.classList.contains("hidden");
    const raise = customerOpen || phoneOpen;

    if (!raise) {
      pad.classList.remove("is-raised");
      pad.style.removeProperty("--look-above-dock");
      return;
    }

    // Doble rAF: en iOS el layout del card a veces llega un frame después
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const gap = 14;
        const h = dock.getBoundingClientRect().height;
        pad.style.setProperty("--look-above-dock", `${Math.round(h + gap)}px`);
        pad.classList.add("is-raised");
      });
    });
  }

  /** Cocina atrás: horno/puerta. Sala al frente: congelador. */
  syncBehindControls(behind = this.renderer?.lookingBehind) {
    const on = !!behind;
    document.getElementById("btn-toggle-oven")?.classList.toggle("hidden", !on);
    document.getElementById("btn-lock-door")?.classList.toggle("hidden", !on);
    document.getElementById("btn-check-freezer")?.classList.toggle("hidden", on);
  }

  isLookingBehind() {
    return !!this.renderer?.lookingBehind;
  }

  onPointer(e, click) {
    // Leer la ficha o ir a elegir una respuesta no debe apartar la vista
    // del mostrador ni activar la mesa que queda detrás del panel.
    if (e.target.closest?.("#customer-panel")) {
      this.hoverTable6 = this.lookingTable6 = false;
      if (!this.prefersButtonLook()) this.renderer.lookEnabled = false;
      return;
    }
    const driveLook = !this.prefersButtonLook();
    this.renderer.setPointer(e.clientX, e.clientY, this.playing && !this.paused, driveLook);
    if (!this.playing || this.paused) {
      this.lookingTable6 = false;
      this.hoverTable6 = false;
      this.renderer.clearLookHold();
      return;
    }
    const over = this.renderer.isOverTable6();
    this.hoverTable6 = over;
    this.lookingTable6 = over;

    if (!click) return;
    if (e.button === 2) return; // click derecho lo maneja contextmenu

    const target = this.renderer.getHoverTarget();
    if (target === "freezer") {
      if (!this.isLookingBehind()) this.checkFreezer(true);
      return;
    }
    if (target === "oven") {
      if (this.isLookingBehind()) this.toggleOven(true);
      return;
    }
    if (target === "door") {
      if (this.isLookingBehind()) this.toggleDoor();
      return;
    }
    if (target === "pizza") {
      if (!this.isLookingBehind() && !this.eyesClosed) this.deliverPizza();
      return;
    }
    if (target === "coffee") {
      if (!this.isLookingBehind()) this.useCoffee();
      return;
    }
    if (target === "table6") {
      this.showInfo("Estás mirando la mesa junto al congelador…");
    }
  }

  /** Jugar: acerca la cámara a la puerta y luego abre la carta de la dueña. */
  async playEnterThenBriefing() {
    if (this._entering || this.playing) return;
    this._entering = true;

    await this.ensureAmbience();
    this.audio?.click?.();

    const menu = document.getElementById("screen-menu");
    menu?.classList.add("entering");

    // Mantener escena 3D visible durante el acercamiento
    this.menuScene?.setActive(true);

    const enterDur = 2.85;
    this.audio?.menuApproach?.(enterDur);

    try {
      await this.menuScene.playEnterAnimation(enterDur);
    } catch {
      /* si falla la animación, seguimos al briefing */
    }

    // Fundido breve a negro antes de la carta
    menu?.classList.add("enter-fade");
    await new Promise((r) => setTimeout(r, 320));

    menu?.classList.remove("entering", "enter-fade");
    this._entering = false;

    this.briefingOnly = false;
    this.updateRulesButtons();
    this.updateIntroButtons();
    this.showScreen("letter");
  }

  nightLabel(compact = false) {
    if (this.night === 6) return "Noche 6 · Sábado";
    return compact ? `Noche ${this.night}/5` : `Noche ${this.night} de 5`;
  }

  updateLunaNote() {
    document.querySelector(".letter-date").textContent = `${this.nightLabel()} · Antes de abrir`;
    const paragraphs = LUNA_NOTES[this.night - 1].map(html => {
      const paragraph = document.createElement("p");
      paragraph.innerHTML = html;
      return paragraph;
    });
    document.querySelector(".letter-body").replaceChildren(...paragraphs);
  }

  beginBriefing(previewOnly) {
    this.briefingOnly = !!previewOnly;
    this.ensureAmbience();
    this.audio?.click?.();
    this.updateRulesButtons();
    this.updateIntroButtons();
    this.showScreen("letter");
  }

  /** Solo la sección "Antes de abrir" (sin reglamento). */
  showInstructions() {
    this.briefingOnly = true;
    this.ensureAmbience();
    this.audio?.click?.();
    this.updateIntroButtons();
    this.showScreen("intro");
  }

  updateIntroButtons() {
    const introBtn = document.getElementById("btn-intro-next");
    if (!introBtn) return;
    if (this.briefingOnly) {
      introBtn.textContent = "Volver al menú";
    } else {
      introBtn.textContent = "Ver el reglamento";
    }
  }

  updateRulesButtons() {
    const startBtn = document.getElementById("btn-close-rules");
    const backBtn = document.getElementById("btn-rules-back-menu");
    if (this.playing) {
      startBtn.textContent = "Cerrar";
      backBtn.classList.add("hidden");
    } else {
      startBtn.textContent = "Empezar el turno";
      backBtn.classList.add("hidden");
    }
  }

  turnDocument(name) {
    turnPage(document.querySelector(".screen.active > :is(.paper, .letter)"));
    this.showScreen(name, true);
  }

  showScreen(name, paperAlreadyPlayed = false) {
    if (this.devPhase && name === "menu") return location.replace(DEV_MENU_URL);
    ["menu", "letter", "intro", "rules", "hud", "pause", "end"].forEach((id) => {
      document.getElementById(`screen-${id}`).classList.toggle("active", id === name);
    });
    const onMenu = name === "menu";
    this.menuScene?.setActive(onMenu);
    if (name === "letter") this.updateLunaNote();
    const documentBody = document.querySelector(`#screen-${name} .document-scroll`);
    if (documentBody) documentBody.scrollTop = 0;
    if (onMenu) this.updateMenuNight();
    this.audio.setMenuWeather(onMenu);
    if (onMenu || name === "end") {
      this.renderer.passage?.clear();
      this.audio.shadowSource?.stop();
      this.audio.stopCounterSound?.();
      syncCoffeeSound(this.audio, 0);
      this.resetPizzaOrders();
    }
    this.storm = null;
    this.stormIn = 8 + Math.random()*12;
    this.renderer.flash = 0;
    this.menuScene.flash = 0;
    this.quality.dirty = true;
    this.quality.reset();
    if (onMenu || name === "letter") {
      this.renderer.clearJumpscare();
      this.audio.stopJumpscare();
    }

    // Sonido de papel al abrir carta / instrucciones / reglamento
    if (!paperAlreadyPlayed && ["letter", "intro", "rules"].includes(name)) {
      this.ensureAmbience().then(() => this.audio?.paperFlip?.());
    }
  }

  pauseGame() {
    if (!this.playing || this.paused) return;
    if (this.counterShadow) this.audio.stopCounterSound?.();
    this.orderVoice.stop();
    syncCoffeeSound(this.audio, 0);
    this.paused = true;
    this.canvas.style.cursor = "default";
    this.setEyesClosed(false);
    this.renderer?.clearLookHold();
    this.audio?.click?.();
    // Mantener HUD debajo; la pausa se superpone
    document.getElementById("screen-hud").classList.add("active");
    document.getElementById("screen-pause").classList.add("active");
  }

  resumeCounterGrowl() {
    const shadow = this.counterShadow;
    if (shadow && !shadow.resolved && shadow.age >= GROWL_START) {
      this.audio.counterSound?.("growl", shadow.age - GROWL_START);
    }
  }

  resumeGame() {
    if (!this.paused) return;
    this.paused = false;
    this.resumeCounterGrowl();
    this.audio?.click?.();
    document.getElementById("screen-pause").classList.remove("active");
    this.showScreen("hud");
  }

  quitToMenu() {
    if (this.devPreview) return location.replace(DEV_MENU_URL);
    this.orderVoice.stop();
    this.paused = false;
    this.playing = false;
    this.devPreview = false;
    this.setEyesClosed(false);
    this.renderer?.clearLookHold();
    this.renderer.setCustomer(null);
    this.hideCustomerPanel();
    this.hidePhone();
    this.audio?.click?.();
    this.ensureAmbience();
    this.showScreen("menu");
  }

  bindWeekActions() {
    const dialog = document.getElementById("reset-week");
    document.getElementById("btn-start").onclick = () => {
      if (this._entering) return;
      if (this.night === 6) dialog.showModal();
      else this.playEnterThenBriefing();
    };
    document.getElementById("btn-epilogue").onclick = () => {
      if (this.campaignComplete && !this._entering && !this.endingActive) this.showCampaignEnding(6, true);
    };
    document.getElementById("btn-saturday").onclick = () => {
      if (this.night === 6) this.playEnterThenBriefing();
    };
    document.getElementById("reset-cancel").onclick = () => dialog.close();
    document.getElementById("reset-confirm").onclick = () => {
      if (!dialog.open || this.night !== 6) return;
      dialog.close();
      this.saveNight(1);
      this.updateMenuNight();
      this.playEnterThenBriefing();
    };
  }

  updateMenuNight() {
    this.syncJumpscareOption();
    const night = this.campaignComplete ? "Semana completada" : this.nightLabel();
    document.getElementById("menu-night").textContent = this.jumpscareEnabled
      ? night : `${night} · Práctica`;
    const unlocked = this.night === 6;
    const saturday = document.getElementById("btn-saturday");
    saturday.hidden = !unlocked;
    document.getElementById("btn-epilogue").hidden = !this.campaignComplete;
    const start = document.getElementById("btn-start");
    start.classList.toggle("primary", !unlocked);
    start.classList.toggle("ghost", unlocked);
    start.textContent = unlocked ? "Reiniciar semana" : !this.jumpscareEnabled ? "Practicar"
      : this.night > 1 ? "Continuar" : "JUGAR";
  }

  updateShiftNight() {
    document.getElementById("night-status").textContent =
      `${this.nightLabel(true)}${this.practiceShift ? " · Práctica" : ""}`;
  }

  async startShift() {
    await this.audio.init();
    this.audio.resume();
    this.practiceShift = !this.jumpscareEnabled;
    this.updateShiftNight();
    this.audio.startAmbience();
    prepareCoffee(this.audio);
    // Cargar la toma local al empezar el turno sin bloquear el primer cuadro.
    if (this.jumpscareEnabled) AudioEngine.prepareJumpscare();
    if (this.night === 6) {
      AudioEngine.prepareJumpscare(true);
      this.audio.prepareShadow?.();
      this.audio.prepareCounterSounds?.();
    }

    this.playing = true;
    this.paused = false;
    this.stormIn = 10 + Math.random() * 14;
    this.storm = null;
    this.renderer.flash = 0;
    this.timeMinutes = 22 * 60;
    if (this.devPhase) {
      if (this.night === 4) this.timeMinutes = THURSDAY_PREVIEW_START;
      if (this.night === 5) this.timeMinutes = FRIDAY_PREVIEW_START;
      if (this.night === 6) this.timeMinutes = VELKHARETH_START;
    }
    this.phaseStarted = false;
    this.counterShadow = null;
    this.counterShadowIn = Infinity;
    this.counterShadowPreviewWhiteEyes = null;
    this.renderer.passage?.clear();
    this.fear = 0;
    this.doorLocked = true;
    this.doorAutoNextIn = 0; // se arma al cruzar las 02:00
    this.freezerOpen = false;
    this.freezerKnock = false;
    this.saturdayBreak = 0;
    this.freezerKnockTimer = this.night === 6 ? 4 + Math.random()*3 : 25 + Math.random() * 40;
    this.freezerAutoPhase = null;
    this.freezerAutoTimer = 0;
    this.freezerAutoCloseIn = -1;
    this.freezerAutoNextIn = this.night === 6 ? 10 + Math.random()*4 : 40 + Math.random() * 45;
    this.ovenOn = true;
    this.ovenOffDeadline = 0;
    this.ovenEventTimer = 45 + Math.random() * 50;
    this.coffeeCooldown = 0;
    this.coffeeReadyAnnounced = true;
    // Negligencia deliberada (regla 13): 8–10 s en mal estado → derrota
    this.neglectFreezer = 0;
    this.neglectOven = 0;
    this.neglectDoor = 0;
    this.neglectFreezerLimit = 0;
    this.neglectOvenLimit = 0;
    this.neglectDoorLimit = 0;
    this.neglectFreezerWarned = false;
    this.neglectOvenWarned = false;
    this.neglectDoorWarned = false;
    this.lookingTable6 = false;
    this.renderer.setLookingBehind(false);
    this.syncBehindControls(false);
    this.renderer.setFreezerOpen(false);
    this.renderer.setOvenOn(true);
    this.table6Timer = 0;
    this.flickerIntensity = 0;
    this.flickerTimer = 35 + Math.random() * 40;
    this.awaitingFlickerReopen = false;
    this._flickerUnsafe = 0;
    this.eyesClosed = false;
    this.eyesClosedNeeded = false;
    this.currentCustomer = null;
    this.pickCustomer = createCustomerPicker();
    this.customerAttendTimer = 0;
    this.customerAttendTicks = 0;
    this.customerQueueTimer = 6;
    this.rushTimer = this.night === 6 ? 12 + Math.random()*6 : 1.5;
    this.phoneActive = false;
    this.phoneRings = 0;
    this.phoneTimer = 0;
    this.phoneNextIn = 50 + Math.random() * 40;
    this.eventCooldown = 0;
    this.warnBanner = { timer: 0, zone: null, eventId: null };
    this.warnQueue = [];
    this.infoBannerTimer = 0;
    this.infoBannerKind = null;
    this.hideWarningBanner();
    this.hideInfoBanner();
    this.resetPizzaOrders();
    this.servedCount = 0;
    this.refusedCount = 0;
    this.renderer.setCustomer(null);
    this.hideCustomerPanel();
    this.hidePhone();
    document.getElementById("eyes-closed").classList.add("hidden");
    document.getElementById("rules-panel").classList.remove("open");
    if (this.devPhase && this.night < 6) {
      this.flickerTimer = this.nextFlickerDelay();
      this.ovenEventTimer = this.nextOvenDelay();
      this.freezerAutoNextIn = this.nextFreezerAutoDelay();
      this.customerQueueTimer = this.nextCustomerDelay();
    }
    this.updateFearUI();
    this.updateClockUI();
    this.showScreen("hud");
    if (this.inVelkharethPhase()) this.enterVelkhareth();
    else this.showInfo(`${this.nightLabel()} · ${this.devPhase ? "Simulador" : this.practiceShift ? "Modo práctica" : "Empieza el turno"}`, 4);
  }

  toggleRulesPanel() {
    document.getElementById("rules-panel").classList.toggle("open");
    this.audio.click();
  }

  setEyesClosed(v) {
    if (!this.playing) return;
    const reopeningAfterFlicker = !v && this.eyesClosed && this.awaitingFlickerReopen;
    this.eyesClosed = v;
    document.getElementById("eyes-closed").classList.toggle("hidden", !v);
    if (!v) this.awaitingFlickerReopen = false;
    if (!reopeningAfterFlicker || this.paused || !this.inVelkharethPhase() ||
        this.flickerIntensity || this.shadowActive) return;
    if (Math.random() < SHADOW_ON_REOPEN_CHANCE) {
      this.renderer.startShadow(this.isLookingBehind());
      this.shadowIn = this.nextShadowDelay();
    } else {
      // Un cruce normal que ya estaba listo tampoco debe salir en este instante.
      this.shadowIn = Math.max(this.shadowIn, 1.25);
    }
  }

  checkFreezer(fromClick = false) {
    if (!this.playing || this.isLookingBehind()) return;
    this.audio.click();

    // Abrir mientras hay golpes = muerte
    if (!this.freezerOpen && this.freezerKnock) {
      this.renderer.setFreezerOpen(true);
      this.freezerOpen = true;
      this.die("freezer_opened");
      return;
    }

    this.freezerOpen = !this.freezerOpen;
    this.renderer.setFreezerOpen(this.freezerOpen);

    if (this.freezerOpen) {
      // Apertura a propósito (no evento auto): empieza el reloj de negligencia
      if (!this.freezerAutoPhase) {
        this.neglectFreezer = 0;
        this.neglectFreezerLimit = 8 + Math.random() * 2;
        this.neglectFreezerWarned = false;
      }
      this.showInfo(
        fromClick
          ? "Abres el congelador. Escarcha, paquetes… y un silencio demasiado denso."
          : "Abres el congelador. [F] o click para cerrar."
      );
      this.addFear(4);
    } else {
      this.neglectFreezer = 0;
      this.neglectFreezerLimit = 0;
      this.neglectFreezerWarned = false;
      this.clearWarningEvent("neglect_freezer");
      // Cerrar a tiempo cancela la emergencia de apertura sola
      if (this.freezerAutoPhase) {
        this.freezerAutoPhase = null;
        this.freezerAutoTimer = 0;
        this.freezerAutoCloseIn = -1;
        this.freezerAutoNextIn = this.nextFreezerAutoDelay();
        this.freezerKnockTimer = Math.max(this.freezerKnockTimer, 5);
        this.clearWarningEvent("freezer_auto");
        this.showInfo("Cierras el congelador a tiempo. El frío se queda dentro.");
      } else {
        this.showInfo("Cierras el congelador. Mejor así.");
      }
      this.addFear(-1);
    }
  }

  useCoffee() {
    if (!this.playing || this.paused || this.isLookingBehind()) return;
    this.audio.click();
    if ((this.coffeeCooldown ?? 0) > 0) {
      const sec = Math.ceil(this.coffeeCooldown);
      this.showInfo(`La cafetera se está recargando… (${sec}s)`);
      return;
    }
    this.coffeeCooldown = coffeeSeconds(this.night);
    this.coffeeReadyAnnounced = false;
    const recovery = this.night === 6 ? 20 : 15;
    this.addFear(-recovery);
    const coffee = this.night === 6 ? "Café doble" : "Un café corto";
    this.showInfo(`${coffee}. El turno pesa un poco menos. (+${recovery}% cordura)`);
  }

  toggleOven(fromClick = false) {
    if (!this.playing || !this.isLookingBehind()) return;
    this.audio.click();

    if (!this.ovenOn) {
      // Encender (cancela emergencia si venía de apagón solo)
      this.ovenOn = true;
      this.ovenOffDeadline = 0;
      this.neglectOven = 0;
      this.neglectOvenLimit = 0;
      this.neglectOvenWarned = false;
      this.ovenEventTimer = this.nextOvenDelay();
      this.renderer.setOvenOn(true);
      this.clearWarningEvent("oven_off");
      this.clearWarningEvent("neglect_oven");
      this.showInfo(
        fromClick
          ? "Reavivas las brasas. El horno vuelve a respirar."
          : "Enciendes el horno."
      );
      this.addFear(-1);
      return;
    }

    // Apagar manualmente: si lo dejas apagado ~8–10 s → derrota (regla 13)
    this.ovenOn = false;
    this.ovenOffDeadline = 0;
    this.neglectOven = 0;
    this.neglectOvenLimit = 8 + Math.random() * 2;
    this.neglectOvenWarned = false;
    this.renderer.setOvenOn(false);
    this.clearWarningEvent("oven_off");
    this.showInfo("Apagas el horno. No lo dejes así demasiado tiempo.");
  }

  toggleDoor() {
    if (!this.playing || !this.isLookingBehind()) return;
    this.audio.click();
    this.doorLocked = !this.doorLocked;
    if (this.doorLocked) {
      this.eventCooldown = 0;
      this.neglectDoor = 0;
      this.neglectDoorLimit = 0;
      this.neglectDoorWarned = false;
      // Tras cerrar de madrugada, puede volver a abrirse sola más tarde
      const hour = this.getDisplayHour();
      if (hour >= 2 && hour < 6) {
        this.doorAutoNextIn = this.nextDoorAutoDelay(true);
      }
      this.clearWarningEvent("door_open");
      this.clearWarningEvent("neglect_door");
      this.showInfo("Cierras la puerta trasera y echas el cerrojo.");
    } else {
      this.eventCooldown = 0;
      this.neglectDoor = 0;
      this.neglectDoorLimit = 8 + Math.random() * 2;
      this.neglectDoorWarned = false;
      this.showInfo("Abres la puerta trasera. No la dejes así demasiado tiempo.");
    }
  }

  /**
   * Info de vista (cocina/comedor): prioridad más baja y estilo tenue.
   * No reemplaza un info normal que aún esté visible.
   */
  showViewInfo(text, dur = 2.2) {
    if (this.infoBannerTimer > 0 && this.infoBannerKind === "info") return;
    this._setInfoBanner(text, dur, "view");
  }

  /** Aviso informativo (arriba derecha): puede coexistir con advertencias. */
  showInfo(text, dur = 2.8) {
    this._setInfoBanner(text, dur, "info");
  }

  _setInfoBanner(text, dur, kind) {
    const el = document.getElementById("info-banner");
    if (!el) return;
    el.textContent = text;
    el.classList.toggle("is-view", kind === "view");
    el.classList.remove("hidden");
    this.infoBannerTimer = dur;
    this.infoBannerKind = kind;
  }

  hideInfoBanner() {
    const el = document.getElementById("info-banner");
    el?.classList.add("hidden");
    el?.classList.remove("is-view");
    this.infoBannerTimer = 0;
    this.infoBannerKind = null;
  }

  /**
   * Las advertencias entran en cola, salvo cuando necesitan mostrarse de inmediato.
   * zone: "kitchen" | "front"
   * eventId + isActive: si el jugador ya resolvió el evento, no se muestra al salir de cola.
   */
  showWarning(text, { zone = "front", eventId = null, isActive = null, dur = 3.2, immediate = false } = {}) {
    const item = {
      text,
      zone,
      eventId,
      dur,
      isActive: typeof isActive === "function" ? isActive : () => true,
    };

    // Misma advertencia ya visible: no la reinicia ni la vuelve a encolar
    if (eventId && this.warnBanner.timer > 0 && this.warnBanner.eventId === eventId) {
      return;
    }

    if (this.warnBanner.timer > 0) {
      if (!immediate) {
        this.enqueueWarning(item);
        return;
      }
      const previous = this.warnBanner.item;
      if (previous?.isActive()) this.enqueueWarning(previous);
    }

    this.displayWarning(item);
  }

  enqueueWarning(item) {
    if (item.eventId) {
      const existing = this.warnQueue.find((q) => q.eventId === item.eventId);
      if (existing) {
        existing.text = item.text;
        existing.zone = item.zone;
        existing.dur = item.dur;
        existing.isActive = item.isActive;
        return;
      }
    }
    this.warnQueue.push(item);
  }

  displayWarning(item) {
    const el = document.getElementById("event-banner");
    if (!el) return;
    el.textContent = item.text;
    el.classList.remove("hidden");
    this.warnBanner.timer = item.dur;
    this.warnBanner.zone = item.zone;
    this.warnBanner.eventId = item.eventId;
    this.warnBanner.item = item;
  }

  hideWarningBanner() {
    document.getElementById("event-banner")?.classList.add("hidden");
    this.warnBanner.timer = 0;
    this.warnBanner.zone = null;
    this.warnBanner.eventId = null;
    this.warnBanner.item = null;
  }

  /** Quita de la cola (y del banner activo) un evento ya resuelto. */
  clearWarningEvent(eventId) {
    if (!eventId) return;
    this.warnQueue = this.warnQueue.filter((q) => q.eventId !== eventId);
    if (this.warnBanner.eventId === eventId) {
      this.hideWarningBanner();
      this.tryShowNextWarning();
    }
  }

  /** Zona preferida = la que el jugador NO está mirando. */
  preferredWarningZone() {
    return this.isLookingBehind() ? "front" : "kitchen";
  }

  pickNextWarning() {
    this.warnQueue = this.warnQueue.filter((q) => {
      try {
        return q.isActive();
      } catch {
        return false;
      }
    });
    if (!this.warnQueue.length) return null;

    const preferred = this.preferredWarningZone();
    const idx = this.warnQueue.findIndex((q) => q.zone === preferred);
    if (idx >= 0) return this.warnQueue.splice(idx, 1)[0];
    return this.warnQueue.shift();
  }

  tryShowNextWarning() {
    if (this.warnBanner.timer > 0) return;
    const next = this.pickNextWarning();
    if (next) this.displayWarning(next);
  }

  updateBanners(dt) {
    if (this.infoBannerTimer > 0) {
      this.infoBannerTimer -= dt;
      if (this.infoBannerTimer <= 0) this.hideInfoBanner();
    }

    if (this.warnBanner.timer > 0) {
      this.warnBanner.timer -= dt;
      if (this.warnBanner.timer <= 0) {
        this.hideWarningBanner();
        this.tryShowNextWarning();
      }
    } else {
      this.tryShowNextWarning();
    }
  }

  hideCustomerPanel() {
    this.setCounterOrder(null);
    document.getElementById("customer-panel").classList.add("hidden");
    document.getElementById("action-buttons").innerHTML = "";
    this.syncLookPadLift();
  }

  hidePhone() {
    document.getElementById("phone-ui").classList.add("hidden");
    this.syncLookPadLift();
  }

  spawnCustomer() {
    if (this.inVelkharethPhase()) return;
    if (this.currentCustomer || this.phoneActive || this.pizzaOrders.length >= ORDER_TABLES.length) return;

    const customer = this.pickCustomer(this.getDisplayHour(), this.fear, this.night);
    this.currentCustomer = customer;
    this.customerAttendTimer = 0;
    this.customerAttendTicks = 0;
    this.renderer.setCustomer(customer, true);
    this.audio.customerEnter();
  }

  customerAtCounter() {
    const customer = this.currentCustomer;
    const witching = this.isWitchingHour();
    this.showCustomerUI(customer);
    // Anomalías inquietantes: −5% cordura al aparecer
    if (this.isUnnervingCustomer(customer)) {
      this.addFear(5);
      if (!this.playing) return;
    }
    this.showInfo(
      witching
        ? "Algo entra… no parece un cliente cualquiera."
        : "Alguien se acerca al mostrador…"
    );
  }

  greetCustomer(customer) {
    if (!this.playing || this.paused || document.hidden || customer !== this.currentCustomer) return;
    this.orderVoice.play(customer.id, this.renderer.speech, () => {
      if (this.devPreview) this.showInfo("No se pudo reproducir el saludo.", 3);
    });
  }

  showCustomerUI(customer) {
    this.setCounterOrder(customer.order);
    this.orderVoice.stop();
    if (!this.counterShadow && (!this.devPreview || this.previewVoice)) this.greetCustomer(customer);
    const panel = document.getElementById("customer-panel");
    panel.classList.remove("hidden");
    document.getElementById("customer-label").textContent = customer.label;
    document.getElementById("customer-desc").textContent = customer.desc;
    const order = document.getElementById("customer-order");
    order.hidden = !customer.order;
    order.textContent = customer.order ?? "";

    const actions = this.devPreview
      ? (this._previewIds.length > 1 ? ["previous", "next"] : [])
      : ["serve_pizza", "serve_garlic", "serve_lookaway", "refuse"];
    const box = document.getElementById("action-buttons");
    box.innerHTML = "";
    if (this.devPreview) {
      const tools = document.createElement("div");
      tools.className = "preview-tools";
      const select = document.createElement("select");
      select.className = "preview-event";
      select.setAttribute("aria-label", "Anomalía de prueba");
      for (const [id, label] of Object.entries(PREVIEW_EVENTS)) select.add(new Option(label, id));
      select.value = customer.eventId;
      select.onchange = () => this.applyDevPreviewCustomer(resolvePreviewCustomer(customer.id, select.value));
      tools.appendChild(select);
      const replay = document.createElement("button");
      replay.className = "btn small preview-order";
      replay.textContent = "▶ Oír saludo";
      replay.onclick = () => {
        this.previewVoice = true;
        this.greetCustomer(customer);
      };
      tools.appendChild(replay);
      const pizzas = document.createElement("button");
      pizzas.className = "btn small";
      pizzas.textContent = "Ver pizzas";
      pizzas.onclick = () => location.assign("?preview=pizza");
      tools.appendChild(pizzas);
      const refuse = document.createElement("button");
      refuse.className = "btn small";
      refuse.textContent = "Rechazar";
      refuse.onclick = () => this.sendCustomerAway("refuse");
      tools.appendChild(refuse);
      if (customer.traits.redEyes) {
        const garlic = document.createElement("button");
        garlic.className = "btn small";
        garlic.textContent = ACTIONS.serve_garlic.label;
        garlic.onclick = () => this.sendCustomerAway("garlic");
        tools.appendChild(garlic);
      }
      if (!customer.traits.claimsManager) {
        const refresh = document.createElement("button");
        refresh.className = "btn small preview-order";
        refresh.textContent = "↻ Otro pedido";
        refresh.onclick = () => {
          const next = resolvePreviewCustomer(customer.id, customer.eventId);
          customer.order = next.order;
          this.setCounterOrder(next.order);
          this.previewVoice = true;
          this.greetCustomer(customer);
          document.getElementById("customer-order").textContent = next.order;
          this.syncLookPadLift();
        };
        tools.appendChild(refresh);
      }
      box.appendChild(tools);
    }
    actions.forEach((key) => {
      const btn = document.createElement("button");
      btn.className = "btn small";
      if (this.devPreview) {
        btn.textContent = key === "previous" ? "← Anterior" : "Siguiente →";
        btn.onclick = () => this.cycleDevPreview(key === "previous" ? -1 : 1);
      } else {
        const a = ACTIONS[key];
        const label = key === "serve_pizza" ? "Tomar pedido" : a.label;
        btn.textContent = `${a.icon} ${label}`;
        btn.onclick = () => this.resolveCustomer(key);
      }
      box.appendChild(btn);
    });
    panel.scrollTop = 0;
    this.syncLookPadLift();
  }

  sendCustomerAway(mode) {
    this.orderVoice.stop();
    this.hideCustomerPanel();
    this.renderer.setCustomer(this.currentCustomer, mode);
  }

  resolveCustomer(action) {
    if (this.devPreview) return;
    const c = this.currentCustomer;
    if (!c || this.renderer.arrival || this.renderer.departure) return;
    if (this.counterShadow) {
      const shadow = this.counterShadow;
      if (!this.playing || this.paused || shadow.age < SHADOW_RISE || shadow.resolved) return;
      this.audio.click();
      if (action !== c.correct) {
        const detail = shadow.whiteEyes ? "Debías rechazarla cuando sus ojos cambiaron a blanco."
          : "Los ojos rojos exigían pan de ajo.";
        this.die("customer", "La sombra se inclina sobre el mostrador.", detail);
        return;
      }
      shadow.resolved = true;
      if (action === "refuse") this.refusedCount++;
      this.audio.fadeCounterGrowl?.(SHADOW_SINK + .4);
      shadow.exitTime = 0;
      this.hideCustomerPanel();
      if (!this.ovenOn || !this.doorLocked) this.showInfo("Revisa la cocina.", 2);
      return;
    }
    this.audio.click();

    const rule = ruleAtService(c, this.getDisplayHour());
    const wasQuick = this.customerAttendTicks === 0;

    if (action === rule.correct) {
      if (action === "serve_pizza" || action === "serve_lookaway") {
        this.queuePizza(c);
      } else if (action === "refuse" || (action === "serve_garlic" && c.anomaly)) {
        this.refusedCount++;
        this.showInfo(c.anomaly ? "Hiciste lo correcto. Se va… despacio." : "Pedido atendido.");
      } else {
        this.servedCount++;
        this.showInfo("Pan de ajo servido.");
      }
      // Atender en menos de 5 s → +5% cordura
      if (wasQuick) this.addFear(-5);
      if (action === "refuse") return this.sendCustomerAway("refuse");
      if (action === "serve_garlic" && c.traits.redEyes) {
        this.sendCustomerAway("garlic");
        return;
      }
      this.clearCustomer();
    } else {
      if (c.anomaly && rule.wrongDeath) {
        this.die("customer", rule.wrongDeath, `Regla relacionada: ${rule.ruleBroken || "juicio"}`);
      } else {
        this.showInfo("Eso no era lo que pedían… sientes que algo se tensa en el aire.");
        this.addFear(18);
        if (this.playing) this.flashDamage();
        if (this.playing && action === "refuse") return this.sendCustomerAway("refuse");
        this.clearCustomer();
      }
    }
  }

  updateRush(dt) {
    if (this.getDisplayHour() !== 22) return;
    this.rushTimer -= dt;
    // Dejar libre la puerta mientras sale el cliente.
    if (this.rushTimer > 0 || this.renderer.departure) return;
    if (this.night === 6) {
      // Una sola visita antes de las 23:00, sin la fila de entre semana.
      this.rushTimer = Infinity;
      this.spawnCustomer();
      return;
    }
    this.rushTimer = 3.5 + Math.random()*2.5;
    if (this.waitingCustomers.length >= 3) return;
    if (!this.waitingCustomers.length && !this.currentCustomer) this.customerQueueTimer = 0;
    this.waitingCustomers.push(this.pickCustomer(22, this.fear, this.night));
    this.renderer.setEntryQueue(this.waitingCustomers);
    this.audio.customerEnter();
  }

  setCounterOrder(order) {
    this.counterOrder = order;
    this.refreshRegister();
  }

  refreshRegister() {
    const order = this.counterOrder ?? this.pizzaOrders?.[0]?.customer.order;
    this.renderer.setRegisterPrice?.(orderPrice(order));
  }

  resetPizzaOrders() {
    this.waitingCustomers = [];
    this.renderer.setEntryQueue(this.waitingCustomers);
    for (const { table } of this.pizzaOrders ?? []) this.renderer.setTableGuest(table, null);
    this.pizzaOrders = [];
    this.renderer.resetRegister();
    this.setCounterOrder(null);
    this.renderer.setPizzaReady(false);
    this.updatePizzaStatus();
  }

  queuePizza(customer) {
    if (this.inVelkharethPhase()) return;
    const free = ORDER_TABLES.filter(id => !this.pizzaOrders.some(order => order.table === id));
    if (!free.length) return;
    const table = free[Math.floor(Math.random() * free.length)];
    this.pizzaOrders.push({ customer, table, remaining: PIZZA_SECONDS });
    if (this.pizzaOrders.length === 1) this.renderer.startBaking(pizzaRecipe(customer.order));
    this.renderer.setTableGuest(table, customer);
    this.refreshRegister();
    this.updatePizzaStatus();
    this.showInfo(`Pedido tomado. El cliente espera en la mesa ${table}.`);
  }

  updatePizzaOrders(seconds) {
    const order = this.pizzaOrders[0];
    if (!order) return;
    if (order.remaining === 0) {
      if (order.hotRemaining > 0) {
        order.hotRemaining -= seconds;
        if (order.hotRemaining < 1e-9) order.hotRemaining = 0;
        this.renderer.updatePizzaSteam(HOT_PIZZA_SECONDS - order.hotRemaining, order.hotRemaining);
      }
      return;
    }
    if (!this.ovenOn) {
      this.updatePizzaStatus();
      return;
    }
    order.remaining = Math.max(0, order.remaining - seconds);
    if (order.remaining === 0) {
      order.hotRemaining = HOT_PIZZA_SECONDS;
      this.renderer.setPizzaReady(true, pizzaRecipe(order.customer.order));
      this.renderer.updatePizzaSteam(0, order.hotRemaining);
      this.audio.tone(620, .16, "sine", .075);
      this.showInfo("Pizza lista. Tócala antes de 20 s para ganar 5 de cordura.");
    }
    this.updatePizzaStatus();
  }

  updatePizzaStatus() {
    const status = document.getElementById("pizza-status");
    const order = this.pizzaOrders[0];
    const text = !order ? "" : order.remaining === 0 ? `Lista · mesa ${order.table}`
      : !this.ovenOn ? "Horno apagado" : `Mesa ${order.table} · ${Math.ceil(order.remaining)} s`;
    if (status.textContent !== text) status.textContent = text;
    status.classList.toggle("hidden", !order);
  }

  deliverPizza() {
    const order = this.pizzaOrders[0];
    if (!order || order.remaining > 0 || this.devPreview) return;
    this.pizzaOrders.shift();
    this.refreshRegister();
    const next = this.pizzaOrders[0];
    this.renderer.setPizzaReady(false);
    if (next) this.renderer.startBaking(pizzaRecipe(next.customer.order));
    this.renderer.setTableGuest(order.table, null);
    this.updatePizzaStatus();
    if (ruleAtService(order.customer, this.getDisplayHour()).correct === "refuse") {
      this.refusedCount++;
      this.showInfo("Ya pasó medianoche. Retiraste la pizza de piña.");
      return;
    }
    this.servedCount++;
    this.renderer.openRegister(this.audio.cashRegister());
    const hot = order.hotRemaining > 0;
    if (hot) this.addFear(-5);
    const bonus = hot ? " (+5% cordura)" : "";
    this.showInfo(`Pizza entregada a la mesa ${order.table}.${bonus}`);
  }

  clearCustomer() {
    this.orderVoice.stop();
    this.currentCustomer = null;
    this.customerAttendTimer = 0;
    this.customerAttendTicks = 0;
    this.renderer.setCustomer(null);
    this.hideCustomerPanel();
    this.customerQueueTimer = this.waitingCustomers.length ? 1.35 : this.nextCustomerDelay();
  }

  startPhone() {
    if (this.phoneActive || this.currentCustomer || this.waitingCustomers.length) return;
    this.phoneActive = true;
    this.phoneRings = 1;
    this.phoneTimer = 0;
    document.getElementById("phone-ui").classList.remove("hidden");
    document.getElementById("ring-count").textContent = "1";
    this.syncLookPadLift();
    this.audio.ring();
    this.showInfo("El teléfono del mostrador…");
  }

  handlePhone(action) {
    if (!this.phoneActive) return;
    this.audio.click();
    const rings = this.phoneRings;

    // Regla: 2 timbres → contestar; 3 → colgar
    if (action === "answer") {
      if (rings === 2) {
        this.showInfo("Una voz lejana: «Gracias por respetar las reglas.» Cuelga.");
        this.addFear(-4);
        this.endPhone();
      } else {
        this.die("phone_wrong");
      }
    } else if (action === "hang") {
      if (rings === 3) {
        this.showInfo("Cuelgas a tiempo. El silencio es una bendición.");
        this.addFear(-3);
        this.endPhone();
      } else {
        this.die("phone_wrong");
      }
    }
  }

  endPhone() {
    this.phoneActive = false;
    this.phoneRings = 0;
    this.hidePhone();
    this.phoneNextIn = 55 + Math.random() * 50;
  }

  addFear(n) {
    this.fear = Math.max(0, Math.min(100, this.fear + n));
    this.updateFearUI();
    // Cordura a 0% → derrota
    if (n > 0 && this.playing && !this.paused && this.fear >= 100) {
      this.die("fear");
    }
  }

  /** Cordura restante 0–100 (UI). */
  getCordura() {
    return 100 - this.fear;
  }

  isUnnervingCustomer(c) {
    const t = c?.traits || {};
    return t.shadow === false || t.redEyes || t.tooManyTeeth || t.claimsManager;
  }

  updateFearUI() {
    const fill = document.getElementById("fear-fill");
    // cordura = 100 - fear
    fill.style.transform = `scaleX(${(100 - this.fear) / 100})`;
  }

  getDisplayHour() {
    // returns hour in 0-23, minutes as decimal optionally via getHourDecimal
    let m = this.timeMinutes;
    if (m >= 24 * 60) m -= 24 * 60;
    return Math.floor(m / 60);
  }

  getHourDecimal() {
    let m = this.timeMinutes;
    if (m >= 24 * 60) m -= 24 * 60;
    return m / 60;
  }

  /** La primera hora deja en pausa el horno y las luces. */
  isCalmHour() {
    return this.getDisplayHour() === 22;
  }

  /** La franja crítica se amplía a partir del viernes. */
  isWitchingHour() {
    return witchingHour(this.night, this.getDisplayHour());
  }

  inVelkharethPhase() {
    return this.night === 6 && this.timeMinutes >= VELKHARETH_START && this.timeMinutes < CLOSE;
  }

  enterVelkhareth() {
    this.phaseStarted = true;
    this.orderVoice.stop();
    this.currentCustomer = null;
    this.customerAttendTimer = this.customerAttendTicks = 0;
    this.resetPizzaOrders();
    this.renderer.setCustomer(null);
    this.hideCustomerPanel();
    this.hideInfoBanner();
    // Mantener las urgencias en curso y adelantar sólo los próximos sucesos.
    this.saturdayBreak = Math.max(1.25, Math.min(this.saturdayBreak, EXTREME_BREAK));
    this.doorAutoNextIn = Math.min(this.doorAutoNextIn || 7, 7);
    this.ovenEventTimer = Math.min(this.ovenEventTimer, 10);
    this.flickerTimer = Math.min(this.flickerTimer, this.nextFlickerDelay());
    this.freezerAutoNextIn = Math.min(this.freezerAutoNextIn, 9);
    this.freezerKnockTimer = Math.min(this.freezerKnockTimer, 8);
    this.shadowIn = .9 + Math.random()*1.1;
    this.counterShadowIn = this.manualShadows ? Infinity : 7 + Math.random()*5;
  }

  sabotageKitchen(penalizeUnrepaired = false) {
    const openDoor = this.doorLocked;
    const stopOven = this.ovenOn;
    if (openDoor) {
      this.doorLocked = false;
      this.eventCooldown = 0;
    }
    if (stopOven) {
      this.ovenOn = false;
      this.ovenOffDeadline = 5;
      this.renderer.setOvenOn(false);
    }
    let message = "";
    if (openDoor && stopOven) message = "El horno se apagó y la puerta trasera se abrió.";
    else if (openDoor) message = "La puerta trasera se abrió.";
    else if (stopOven) message = "El horno se apagó.";
    if (penalizeUnrepaired && (!openDoor || !stopOven)) {
      this.addFear(10);
      if (!this.playing) return;
      message = message ? `${message} Dejaste una avería pendiente. (−10% cordura)`
        : "Dejaste la cocina sin reparar. (−10% cordura)";
    }
    if (message) this.showInfo(message, 3);
  }

  updateCounterShadow(dt) {
    if (!this.counterShadow) {
      this.counterShadowIn -= dt;
      if (this.counterShadowIn > 0 || this.flickerIntensity ||
          this.phoneActive || (!this.manualShadows && (!this.ovenOn || !this.doorLocked))) return;
      const whiteEyes = this.counterShadowPreviewWhiteEyes ?? (Math.random() < .5);
      this.counterShadowPreviewWhiteEyes = null;
      this.counterShadow = { age: 0, resolved: false, exitTime: 0, whiteEyes };
      this.currentCustomer = {
        id: "counter_shadow", label: "Una presencia", desc: "Dos ojos rojos te observan en silencio.",
        order: null, correct: whiteEyes ? "refuse" : "serve_garlic",
        traits: { redEyes: true, shadow: false },
      };
      this.customerAttendTimer = this.customerAttendTicks = 0;
      this.renderer.setCustomer(this.currentCustomer);
      this.sabotageKitchen();
    }
    const shadow = this.counterShadow;
    if (shadow.resolved) {
      const previousTime = shadow.exitTime;
      shadow.exitTime += dt;
      if (previousTime < SHADOW_SINK && shadow.exitTime >= SHADOW_SINK) {
        this.audio.counterSound?.("laugh");
        this.sabotageKitchen(true);
        if (!this.playing) return;
      }
      if (shadow.exitTime >= SHADOW_EXIT) {
        this.clearCustomer();
        this.counterShadow = null;
        this.counterShadowIn = this.manualShadows ? Infinity : 12 + Math.random()*7;
      }
      return;
    }
    const rising = shadow.age < SHADOW_RISE;
    const previousAge = shadow.age;
    shadow.age += dt;
    if (previousAge < GROWL_START && shadow.age >= GROWL_START) {
      this.audio.counterSound?.("growl");
    }
    if (shadow.age < SHADOW_RISE) return;
    if (rising) this.showCustomerUI(this.currentCustomer);
    if (!this.flickerIntensity) {
      this.updateCustomerWait(rising ? shadow.age - SHADOW_RISE : dt, COUNTER_WAIT_SECONDS);
    }
  }

  nextShadowDelay() {
    return 4.5 + Math.random() * 2;
  }

  get shadowActive() {
    const passage = this.renderer.passage;
    return !!passage && (passage.group.visible || passage.lightFactor < 1);
  }

  scheduleShadow(dt) {
    if (this.manualShadows) return;
    this.shadowIn = Math.max(0, this.shadowIn - dt);
    if (this.shadowIn === 0 && !this.shadowActive && this.flickerIntensity === 0 &&
        !(this.awaitingFlickerReopen && this.eyesClosed)) {
      const behind = this.isLookingBehind();
      this.renderer.startShadow(Math.random() < .8 ? behind : !behind);
      this.shadowIn = this.nextShadowDelay();
    }
  }

  /** Multiplicador de cadencia de eventos raros (solo afecta countdowns) */
  eventPressure() {
    let p = this.inVelkharethPhase() ? 3.7 : this.isWitchingHour() ? 2.6 : 1;
    // ≤50% cordura → eventos un 5% más frecuentes
    if (this.fear >= 50) p *= 1.05;
    return p * nightPressure(this.night);
  }

  get sanityPenalty() {
    return this.night === 6 ? 10 : 5;
  }

  // El sábado separa los fallos que quitan cordura, sin alargar los plazos de respuesta.
  triggerHazard(penalty = this.sanityPenalty) {
    if (this.night === 6 && this.isWitchingHour()) this.saturdayBreak = this.inVelkharethPhase() ? EXTREME_BREAK : 3.6;
    this.addFear(penalty);
  }

  /** Intervalos más cortos en la hora bruja */
  nextFlickerDelay() {
    if (this.inVelkharethPhase()) return 6 + Math.random()*6;
    if (this.night === 6 && this.isWitchingHour()) return 7 + Math.random()*9;
    return this.isWitchingHour()
      ? 8 + Math.random() * 12
      : 30 + Math.random() * 45;
  }

  nextOvenDelay() {
    if (this.inVelkharethPhase()) return 8 + Math.random()*10;
    if (this.night === 6 && this.isWitchingHour()) return 8 + Math.random()*13;
    return this.isWitchingHour()
      ? 10 + Math.random() * 16
      : 40 + Math.random() * 55;
  }

  nextFreezerAutoDelay() {
    if (this.inVelkharethPhase()) return 4 + Math.random()*6;
    if (this.night === 6 && this.isWitchingHour()) return 6 + Math.random()*11;
    return this.isWitchingHour()
      ? 8 + Math.random() * 14
      : 35 + Math.random() * 50;
  }

  nextDoorAutoDelay(afterManualClose = false) {
    if (this.inVelkharethPhase()) return afterManualClose ? 4 + Math.random()*8 : 3 + Math.random()*6;
    if (this.night === 6 && this.isWitchingHour()) {
      return afterManualClose ? 5 + Math.random()*9 : 3 + Math.random()*8;
    }
    if (this.isWitchingHour()) {
      return afterManualClose ? 6 + Math.random() * 12 : 4 + Math.random() * 10;
    }
    return afterManualClose ? 20 + Math.random() * 40 : 12 + Math.random() * 28;
  }

  nextCustomerDelay() {
    return this.isWitchingHour()
      ? 4 + Math.random() * 6
      : 10 + Math.random() * 14;
  }

  updateClockUI() {
    const minute = Math.floor(this.timeMinutes);
    if (minute === this.displayedMinute) return;
    this.displayedMinute = minute;
    document.getElementById("clock").textContent = formatShiftTime(minute);
  }

  flashDamage({ spectral = false } = {}) {
    const el = document.getElementById("blood-flash");
    el.classList.toggle("spectral", spectral);
    el.classList.add("on");
    setTimeout(() => el.classList.remove("on"), 700);
  }

  die(kind, customMsg, customDetail) {
    if (this.devPreview) return;
    this.audio.stopCounterSound?.();
    this.renderer.passage?.clear();
    this.orderVoice.stop();
    // Abrir ojos antes de cortar el turno (setEyesClosed no actúa si !playing)
    this.awaitingFlickerReopen = false;
    this.setEyesClosed(false);
    syncCoffeeSound(this.audio, 0);
    this.playing = false;
    this.paused = false;
    this.renderer?.clearLookHold?.();

    // Ocultar los controles y avisos antes del final del turno.
    document.getElementById("screen-hud")?.classList.remove("active");
    document.getElementById("screen-pause")?.classList.remove("active");
    document.getElementById("screen-rules")?.classList.remove("active");
    document.getElementById("rules-panel")?.classList.remove("open");
    document.getElementById("event-banner")?.classList.add("hidden");
    document.getElementById("info-banner")?.classList.add("hidden");
    document.getElementById("customer-panel")?.classList.add("hidden");
    document.getElementById("phone-ui")?.classList.add("hidden");

    document.getElementById("btn-restart").textContent = `Reintentar noche ${this.night}`;
    const d = DEATHS[kind] || DEATHS.fear;
    const title = document.getElementById("end-title");
    document.getElementById("screen-end").classList.toggle("simple-loss", !this.jumpscareEnabled);
    title.textContent = this.jumpscareEnabled ? d.title : "Perdiste";
    title.classList.remove("win");
    const endTime = document.getElementById("end-time");
    endTime.textContent = formatShiftTime(this.timeMinutes);
    endTime.dateTime = endTime.textContent;
    endTime.hidden = false;
    document.getElementById("end-message").textContent = customMsg || d.message;
    document.getElementById("end-detail").textContent = customDetail || d.detail;

    if (!this.jumpscareEnabled) {
      document.getElementById("blood-flash").classList.remove("on", "spectral");
      this.showScreen("end");
      return;
    }

    const trueForm = this.inVelkharethPhase();
    if (trueForm) {
      document.getElementById("end-detail").textContent +=
        " La figura humana era un disfraz. Has visto la verdadera forma de Velkhareth.";
    }
    this.audio.jumpscare(0, trueForm);
    this.renderer.triggerJumpscare(trueForm);
    this.flashDamage({ spectral: true });
  }

  saveNight(night, complete = false) {
    this.night = night;
    this.campaignComplete = complete;
    this.populateRules();
    try { localStorage.setItem("bella-luna-night", complete ? "complete-6" : String(night)); } catch {}
  }

  showCampaignEnding(night, preview = false) {
    this.endingActive = true;
    this.showScreen("ending");
    syncCoffeeSound(this.audio, 0);
    this.audio.stopAmbient();
    showEnding({
      night, preview, audio: this.audio, onExit: () => {
        this.endingActive = false;
        this.showScreen("menu");
        document.getElementById("btn-start").focus();
        this.ensureAmbience();
      },
    });
  }

  win() {
    this.audio.stopCounterSound?.();
    this.renderer.passage?.clear();
    this.orderVoice.stop();
    this.playing = false;
    this.paused = false;
    document.getElementById("screen-pause").classList.remove("active");
    this.audio.winChime();
    const d = DEATHS.win;
    document.getElementById("screen-end").classList.remove("simple-loss");
    document.getElementById("end-time").hidden = true;
    const title = document.getElementById("end-title");
    const completed = this.night;
    if (this.practiceShift || this.devPhase) {
      title.textContent = this.devPhase ? "Prueba completada" : "Práctica completada";
      document.getElementById("btn-restart").textContent = `Volver a jugar la noche ${completed}`;
    } else {
      this.saveNight(Math.min(6, completed + 1), completed === 6);
      if (completed >= 5) {
        this.showCampaignEnding(completed);
        return;
      }
      document.getElementById("btn-restart").textContent = `Empezar noche ${this.night}`;
      title.textContent = `Noche ${completed} superada`;
    }
    title.classList.add("win");
    document.getElementById("end-message").textContent = this.devPhase ? "Llegaste a las seis sin modificar la campaña." : this.practiceShift
      ? "Llegaste a las seis. Tu progreso sigue en la misma noche." : d.message;
    document.getElementById("end-detail").textContent =
      `${d.detail} Atendiste ${this.servedCount} pedidos y rechazaste ${this.refusedCount} amenazas.`;
    this.showScreen("end");
  }

  updateStorm(dt) {
    this.stormIn = (this.stormIn ?? (8 + Math.random()*10)) - dt;
    if (this.stormIn <= 0) {
      const visible = Math.random() < 0.65;
      const distance = visible ? Math.random() : 1;
      this.storm = {
        age: 0, delay: 0.85 + distance * 2.8,
        strength: 1 - distance * 0.52, visible,
      };
      this.stormIn = 21 + Math.random() * 35;
    }
    const storm = this.storm;
    if (!storm) return;
    storm.age += dt;
    const t = storm.age;
    // Un solo destello, con entrada breve y caída gradual.
    const flash = storm.visible && t < 1
      ? storm.strength * Math.min(1, t / .065) * Math.exp(-5 * Math.max(0, t - .065)) : 0;
    if (this.menuScene.active) this.menuScene.flash = flash;
    else this.renderer.flash = flash;
    if (t >= storm.delay) {
      this.audio.thunder(storm.strength);
      this.storm = null;
    }
  }

  update(dt) {
    if (this.devPreview) {
      if (this.renderer.departure && advanceDeparture(this.renderer, dt)) {
        this.applyDevPreviewCustomer(this.currentCustomer);
      }
      this.renderer.update(dt, {
        flickerIntensity: 0.04,
        lookingTable6: false,
        doorLocked: true,
        freezerKnock: false,
        freezerOpen: false,
        ovenOn: true,
        hourDecimal: this.getHourDecimal(),
        hoverTable6: false,
      });
      return;
    }

    if (!this.playing || this.paused) {
      const scaring = this.renderer.jumpscare > 0;
      this.renderer.update(dt, {
        freezeGuests: true,
        flickerIntensity: this.paused ? 0.08 : 0.05,
        lookingTable6: false,
        doorLocked: this.doorLocked ?? true,
        freezerKnock: false,
        freezerOpen: this.freezerOpen ?? false,
        ovenOn: this.ovenOn !== false,
        hourDecimal: this.playing ? this.getHourDecimal() : 23,
        hoverTable6: false,
      });
      if (scaring && !this.renderer.jumpscare) this.showScreen("end");
      return;
    }

    this.updateStorm(dt);
    // 8 horas de turno (~22:00→06:00) en ~4.5 minutos reales
    const timeScale = 1.8;
    const beforeEleven = this.timeMinutes < 23 * 60;
    if (!this.manualShadows) this.timeMinutes += dt * timeScale;
    if (this.timeMinutes >= CLOSE) {
      this.win();
      return;
    }
    const extreme = this.inVelkharethPhase();
    if (extreme && !this.phaseStarted) this.enterVelkhareth();
    if (this.night === 6 && beforeEleven && this.timeMinutes >= 23 * 60) {
      this.flickerTimer = this.nextFlickerDelay();
      this.ovenEventTimer = this.nextOvenDelay();
      this.freezerAutoNextIn = Math.min(this.freezerAutoNextIn, this.nextFreezerAutoDelay());
      this.freezerKnockTimer = Math.min(this.freezerKnockTimer, 12 + Math.random()*18);
      this.showInfo("Son las once. Aguanta hasta las seis.", 3);
    }
    if (!extreme) this.updatePizzaOrders(dt);

    this.updateClockUI();

    if ((this.coffeeCooldown ?? 0) > 0) {
      this.coffeeCooldown = Math.max(0, this.coffeeCooldown - dt);
      syncCoffeeSound(this.audio, this.coffeeCooldown, coffeeSeconds(this.night));
      if (this.coffeeCooldown <= 0 && !this.coffeeReadyAnnounced) {
        this.coffeeReadyAnnounced = true;
        this.showInfo("La cafetera está lista otra vez.", 2.2);
      }
    }

    if (extreme) {
      this.updateCounterShadow(dt);
      if (!this.playing) return;
      this.scheduleShadow(dt);
    }
    if (this.manualShadows) {
      this.updateBanners(dt);
      this.updateRoom(dt, extreme);
      return;
    }

    // Mesa 6
    if (this.night > 1 && this.lookingTable6 && !this.eyesClosed) {
      this.table6Timer += dt * nightPressure(this.night);
      if (this.table6Timer >= 3) {
        this.die("table6");
        return;
      }
      if (this.table6Timer > 1.5) {
        this.showWarning("Algo raro se ve en la mesa junto al congelador…", {
          zone: "front",
          eventId: "table6",
          isActive: () => this.lookingTable6 && this.table6Timer > 1.5,
          dur: 2.2,
        });
      }
    } else {
      this.table6Timer = Math.max(0, this.table6Timer - dt * 1.5);
      this.clearWarningEvent("table6");
    }

    // Puerta trasera después de 02:00
    const hour = this.getDisplayHour();
    const past2 = hour >= 2 && hour < 6;
    const separateDoorAndFlicker = past2 && (this.night === 5 || this.night === 6);
    const calm = this.isCalmHour();
    const freezerActive = !calm || this.night === 6;
    // Los fallos nuevos esperan a que vuelva la luz. Los ya activos
    // conservan el tiempo de reparación que les quedaba.
    const pauseRepairs = extreme && !!this.flickerIntensity;
    this.saturdayBreak = Math.max(0, this.saturdayBreak - dt);
    if (pauseRepairs) this.saturdayBreak = Math.max(this.saturdayBreak, .35);
    const pressure = this.eventPressure();
    // Las averías son más frecuentes el sábado. Cada una deja margen
    // para reaccionar incluso con la cafetera en recarga.
    const breakdownPenalty = this.night === 6 ? 5 : this.sanityPenalty;

    // A partir de las 02:00 puede abrirse sola (más a menudo 03:00–04:00)
    if (past2) {
      // El viernes y el sábado, la apertura automática espera a que vuelvan las luces.
      if (this.doorLocked && !(separateDoorAndFlicker && this.flickerIntensity)) {
        if (this.doorAutoNextIn <= 0) {
          this.doorAutoNextIn = this.nextDoorAutoDelay(false);
        } else {
          if (!this.saturdayBreak) this.doorAutoNextIn -= dt * pressure;
          if (this.doorAutoNextIn <= 0) {
            this.doorLocked = false;
            this.eventCooldown = 0;
            this.audio.noiseBurst?.(0.25, 0.07, {
              freq: 220, filter: "lowpass", color: "brown",
            });
            this.triggerHazard(breakdownPenalty);
            if (!this.playing) return;
            this.showWarning("La puerta trasera está abierta", {
              zone: "kitchen",
              eventId: "door_open",
              isActive: () => !this.doorLocked,
            });
          }
        }
      }
    } else {
      this.doorAutoNextIn = 0;
    }

    // La visita da tiempo a responder antes de exigir las dos reparaciones.
    const waitingForResponse = this.counterShadow && !this.counterShadow.resolved;
    if (this.night > 1 && past2 && !this.doorLocked && !waitingForResponse) {
      if (!pauseRepairs) this.eventCooldown += dt;
      if (this.eventCooldown > 4) {
        this.die("door_unlocked");
        return;
      }
    } else {
      this.eventCooldown = 0;
    }

    // —— Negligencia deliberada (regla 13): aviso a ~45%, derrota a 8–10 s ——
    if (this.freezerOpen && !this.freezerAutoPhase && this.neglectFreezerLimit > 0) {
      this.neglectFreezer += dt;
      if (!this.neglectFreezerWarned && this.neglectFreezer >= this.neglectFreezerLimit * 0.45) {
        this.neglectFreezerWarned = true;
        this.showWarning("El congelador lleva demasiado tiempo abierto…", {
          zone: "front",
          eventId: "neglect_freezer",
          isActive: () => this.freezerOpen && !this.freezerAutoPhase,
          dur: 3.6,
        });
      }
      if (this.neglectFreezer >= this.neglectFreezerLimit) {
        this.die("neglect_freezer");
        return;
      }
    } else if (!this.freezerOpen) {
      this.neglectFreezer = 0;
      this.neglectFreezerWarned = false;
    }

    if (!this.ovenOn && this.ovenOffDeadline <= 0 && this.neglectOvenLimit > 0) {
      this.neglectOven += dt;
      if (!this.neglectOvenWarned && this.neglectOven >= this.neglectOvenLimit * 0.45) {
        this.neglectOvenWarned = true;
        this.showWarning("El horno lleva demasiado tiempo apagado…", {
          zone: "kitchen",
          eventId: "neglect_oven",
          isActive: () => !this.ovenOn && this.ovenOffDeadline <= 0,
          dur: 3.6,
        });
      }
      if (this.neglectOven >= this.neglectOvenLimit) {
        this.die("neglect_oven");
        return;
      }
    } else if (this.ovenOn) {
      this.neglectOven = 0;
      this.neglectOvenWarned = false;
    }

    if (!this.doorLocked && this.neglectDoorLimit > 0) {
      this.neglectDoor += dt;
      if (!this.neglectDoorWarned && this.neglectDoor >= this.neglectDoorLimit * 0.45) {
        this.neglectDoorWarned = true;
        this.showWarning("La puerta trasera sigue sin llave…", {
          zone: "kitchen",
          eventId: "neglect_door",
          isActive: () => !this.doorLocked && this.neglectDoorLimit > 0,
          dur: 3.6,
        });
      }
      if (this.neglectDoor >= this.neglectDoorLimit) {
        this.die("neglect_door");
        return;
      }
    } else if (this.doorLocked) {
      this.neglectDoor = 0;
      this.neglectDoorWarned = false;
    }

    // —— Horno: apagón espontáneo (pausado 22:00–23:00) ——
    if (!calm && this.ovenOn && this.ovenOffDeadline <= 0) {
      if (!this.saturdayBreak) this.ovenEventTimer -= dt * pressure;
      if (this.ovenEventTimer <= 0) {
        this.ovenOn = false;
        this.ovenOffDeadline = 5;
        this.renderer.setOvenOn(false);
        this.audio.noiseBurst?.(0.35, 0.1, { freq: 180, filter: "lowpass", color: "brown" });
        this.triggerHazard(breakdownPenalty);
        if (!this.playing) return;
        this.showWarning("¡El horno se apagó!", {
          zone: "kitchen",
          eventId: "oven_off",
          isActive: () => !this.ovenOn && this.ovenOffDeadline > 0,
        });
      }
    } else if (!this.ovenOn && this.ovenOffDeadline > 0 && !waitingForResponse) {
      if (!pauseRepairs) this.ovenOffDeadline -= dt;
      if (this.ovenOffDeadline <= 0) {
        this.die("oven_cold");
        return;
      }
    }

    // —— Congelador: auto-apertura y golpes NUNCA a la vez (mín. 5 s entre ellos) ——
    if (freezerActive && !this.freezerAutoPhase && !this.freezerKnock && !this.freezerOpen) {
      if (!this.saturdayBreak) this.freezerAutoNextIn -= dt * pressure;
      if (this.freezerAutoNextIn <= 0) {
        this.freezerOpen = true;
        this.renderer.setFreezerOpen(true);
        this.freezerAutoPhase = "grace";
        this.freezerAutoTimer = 5;
        this.freezerAutoCloseIn = Math.random() < 0.55 ? 1.2 + Math.random() * 3.5 : -1;
        // Empujar golpes para que no coincidan
        this.freezerKnockTimer = Math.max(this.freezerKnockTimer, 5 + Math.random() * 3);
        this.audio.noiseBurst?.(0.2, 0.08, { freq: 320, filter: "bandpass", Q: 2, color: "pink" });
        this.triggerHazard(breakdownPenalty);
        if (!this.playing) return;
        this.showWarning(
          this.freezerAutoCloseIn > 0
            ? "El congelador se abrió solo…"
            : "El congelador se abrió solo. No se ve que vaya a cerrarse…",
          {
            zone: "front",
            eventId: "freezer_auto",
            isActive: () => !!this.freezerAutoPhase && this.freezerOpen,
          }
        );
      }
    } else if (this.freezerAutoPhase === "grace") {
      this.freezerAutoTimer -= dt;
      if (this.freezerAutoCloseIn > 0) {
        this.freezerAutoCloseIn -= dt;
        if (this.freezerAutoCloseIn <= 0 && this.freezerOpen) {
          this.freezerOpen = false;
          this.renderer.setFreezerOpen(false);
          this.freezerAutoPhase = null;
          this.freezerAutoTimer = 0;
          this.freezerAutoCloseIn = -1;
          this.freezerAutoNextIn = this.nextFreezerAutoDelay();
          this.freezerKnockTimer = Math.max(this.freezerKnockTimer, 5);
          this.clearWarningEvent("freezer_auto");
          this.showInfo("El congelador se cerró solo. Por ahora.");
        }
      }
      if (this.freezerAutoPhase === "grace" && this.freezerAutoTimer <= 0 && this.freezerOpen) {
        this.freezerAutoPhase = "must_close";
        this.freezerAutoTimer = 5;
        this.showWarning("¡El congelador sigue abierto!", {
          zone: "front",
          eventId: "freezer_auto",
          isActive: () => this.freezerAutoPhase === "must_close" && this.freezerOpen,
        });
      }
    } else if (this.freezerAutoPhase === "must_close") {
      this.freezerAutoTimer -= dt;
      if (this.freezerAutoTimer <= 0 && this.freezerOpen) {
        this.die("freezer_ajar");
        return;
      }
    }

    // Golpes: no cuentan si hay auto-apertura / puerta abierta por evento
    if (freezerActive && !this.freezerKnock && !this.freezerAutoPhase && !this.freezerOpen) {
      this.freezerKnockTimer -= dt * pressure;
      // Reservar la próxima apertura si ya está cerca. De otro modo los
      // golpes repetidos impiden que el congelador llegue a abrirse.
      if (this.freezerKnockTimer <= 0 && (!extreme || this.freezerAutoNextIn > 7)) {
        this.freezerKnock = true;
        this._knockLeft = extreme ? 3 + Math.random()*2 : 8 + Math.random() * 6;
        this.freezerAutoNextIn = Math.max(this.freezerAutoNextIn, 5 + Math.random() * 3);
        this.showWarning("…golpes sordos desde el congelador.", {
          zone: "front",
          eventId: "freezer_knock",
          isActive: () => this.freezerKnock,
        });
        this.audio.knock();
      }
    } else if (this.freezerKnock) {
      if (Math.random() < (extreme ? 1-Math.exp(-6*dt) : this.isWitchingHour() ? 0.08 : 0.04)) this.audio.knock();
      this._knockLeft -= dt;
      if (this._knockLeft <= 0) {
        this.freezerKnock = false;
        this.freezerKnockTimer = extreme ? 8 + Math.random()*9 : this.isWitchingHour()
          ? 12 + Math.random() * 18
          : 40 + Math.random() * 50;
        this.freezerAutoNextIn = Math.max(this.freezerAutoNextIn, 5);
        this.clearWarningEvent("freezer_knock");
        this.showInfo("Los golpes cesan. No abras esa puerta.");
      }
    } else if (this.freezerAutoPhase || this.freezerOpen) {
      // Mientras el otro evento está activo, no dejar el timer de golpes en 0
      if (this.freezerKnockTimer < 5) this.freezerKnockTimer = 5;
    }

    // El parpadeo puede quedar listo durante un cruce. Espera a que se
    // disipe la estela y vuelvan las luces antes de pedir cerrar los ojos.
    if (extreme && !this.flickerIntensity) this.flickerTimer = Math.max(0, this.flickerTimer - dt * pressure);
    if (!calm && !(extreme && this.shadowActive)) {
      if (!extreme && !this.saturdayBreak) this.flickerTimer -= dt * pressure;
      const kitchenOrCounterBusy = !this.doorLocked || !this.ovenOn || !!this.counterShadow;
      // Si ya hay una urgencia o una visita, basta dejar medio segundo
      // desde el último fallo para que se vea el primer aviso.
      const canFlicker = !this.saturdayBreak ||
        (extreme && kitchenOrCounterBusy && this.saturdayBreak <= EXTREME_BREAK - .5);
      const canCloseEyes = extreme
        ? !this.freezerOpen && !this.phoneActive
        : !separateDoorAndFlicker || this.doorLocked;
      if (canFlicker && canCloseEyes && this.flickerTimer <= 0 && this.flickerIntensity === 0) {
        this.flickerIntensity = 1;
        this.triggerHazard();
        if (!this.playing) return;
        this.eyesClosedNeeded = true;
        this._flickerLeft = 3.5 + Math.random() * 1.5;
        this.showWarning("Las luces parpadean. Cierra los ojos.", {
          zone: "front",
          eventId: "flicker",
          immediate: extreme,
          isActive: () => this.flickerIntensity > 0,
        });
        this.audio.noiseBurst(0.15, 0.1);
      }
    }
    if (this.flickerIntensity > 0) {
      this._flickerLeft -= dt;
      if (!this.eyesClosed) {
        this._flickerUnsafe = (this._flickerUnsafe ?? 0) + dt;
        if (this._flickerUnsafe > 1.6) {
          this.die("flicker_eyes");
          return;
        }
      } else {
        this._flickerUnsafe = 0;
      }
      if (this._flickerLeft <= 0) {
        this.flickerIntensity = 0;
        this.awaitingFlickerReopen = extreme && this.eyesClosed;
        this.eyesClosedNeeded = false;
        this._flickerUnsafe = 0;
        this.flickerTimer = this.nextFlickerDelay();
        this.clearWarningEvent("flicker");
        if (this.eyesClosed) this.showInfo("Las luces se estabilizan. Puedes abrir los ojos.");
      }
    }

    // Teléfono
    if (!this.phoneActive) {
      this.phoneNextIn -= dt * nightPressure(this.night);
      if (this.phoneNextIn <= 0 && !(extreme && this.flickerIntensity)) this.startPhone();
    } else {
      this.phoneTimer += dt;
      if (this.phoneTimer >= 1.8 && this.phoneRings < 3) {
        this.phoneRings++;
        this.phoneTimer = 0;
        document.getElementById("ring-count").textContent = String(this.phoneRings);
        this.audio.ring();
      }
      if (this.phoneRings >= 3 && this.phoneTimer > 2.5) {
        // no actuó a tiempo tras el 3er timbre
        this.die("phone_wrong");
        return;
      }
    }

    if (!extreme) this.updateCustomers(dt);
    if (!this.playing) return;
    this.updateBanners(dt);
    this.updateRoom(dt, extreme);
  }

  updateCustomers(dt) {
    // Solo cuenta la espera del cliente que ya llegó al mostrador.
    this.updateRush(dt);
    if (this.waitingCustomers.length) {
      const free = !this.currentCustomer && !this.phoneActive && this.pizzaOrders.length < ORDER_TABLES.length;
      if (free) this.customerQueueTimer -= dt;
      if (advanceQueue(this.renderer, dt, free && this.customerQueueTimer <= 0)) {
        this.currentCustomer = this.waitingCustomers.shift();
        this.renderer.setEntryQueue(this.waitingCustomers);
        this.renderer.setCustomer(this.currentCustomer);
        this.customerAtCounter();
        if (!this.playing) return;
      }
    }
    if (this.renderer.departure) {
      if (advanceDeparture(this.renderer, dt)) this.clearCustomer();
    } else if (this.renderer.arrival) {
      if (advanceArrival(this.renderer, dt)) this.customerAtCounter();
      if (!this.playing) return;
    } else if (this.currentCustomer) {
      this.updateCustomerWait(dt);
    } else if (!this.phoneActive && !this.waitingCustomers.length) {
      this.customerQueueTimer -= dt;
      if (this.getDisplayHour() !== 22 && this.customerQueueTimer <= 0) this.spawnCustomer();
      if (!this.playing) return;
    }

  }

  updateCustomerWait(dt, interval = 5) {
    this.customerAttendTimer += dt;
    while (this.customerAttendTimer >= interval) {
      this.customerAttendTimer -= interval;
      this.customerAttendTicks += 1;
      this.addFear(this.sanityPenalty);
      if (!this.playing) return;
      this.showInfo(`La espera te desgasta… (−${this.sanityPenalty}% cordura)`, 2.2);
    }
  }

  updateRoom(dt, extreme) {
    const hour = this.getDisplayHour();
    const calm = this.isCalmHour();
    const note = document.getElementById("ambient-note");
    let message;
    if (!this.ovenOn && this.ovenOffDeadline > 0) {
      message = 'Horno apagado.';
    } else if (this.freezerAutoPhase === "must_close") {
      message = 'Cierra el congelador.';
    } else if (this.freezerAutoPhase === "grace") {
      message = "El congelador quedó abierto…";
    } else if (this.freezerKnock) message = "Algo golpea el metal del congelador…";
    else if (this.flickerIntensity > 0) message = "El neón chisporrotea.";
    else if (!this.ovenOn) message = "El horno está apagado.";
    else if (this.isWitchingHour()) message = "Hora crítica. Todo empuja a la vez.";
    else if (hour >= 0 && hour < 4) message = "La lluvia no debería sonar así.";
    else if (calm && this.night === 6) message = "Escucha el congelador.";
    else if (calm) message = "Turno tranquilo. Todavía.";
    else message = "Huele a orégano y a algo más viejo.";

    if (note.textContent !== message) note.textContent = message;
    const status = document.getElementById("shift-status");
    const label =
      this.isWitchingHour()
        ? "HORA CRÍTICA"
        : hour >= 0 && hour < 6
          ? "MADRUGADA"
          : "ABIERTO";

    const statusText = this.manualShadows ? "DEV · SOMBRAS" : label;
    if (status.textContent !== statusText) status.textContent = statusText;

    const impact = this.renderer.update(dt, {
      shadowPhase: extreme,
      counterShadow: this.counterShadow,
      eyesClosed: this.eyesClosed,
      coffeeRemaining: this.coffeeCooldown,
      coffeeDuration: coffeeSeconds(this.night),
      paranormal: this.night > 1,
      flickerIntensity: this.flickerIntensity,
      lookingTable6: this.lookingTable6,
      doorLocked: this.doorLocked,
      freezerKnock: this.freezerKnock,
      freezerOpen: this.freezerOpen,
      ovenOn: this.ovenOn,
      hourDecimal: this.getHourDecimal(),
      hoverTable6: this.hoverTable6,
    });
    if (impact) {
      this.audio.shadowPass(impact, this.renderer.passage.duration);
      // Una aparición puede dejar al jugador al límite, nunca matarlo.
      this.addFear(Math.min(5, Math.max(0, this.getCordura() - 1)));
    }
  }

  loop(ts) {
    requestAnimationFrame(this.loop);
    if (document.hidden || this.endingActive) return;
    const elapsed = (ts - (this.lastTs || ts)) / 1000;
    this.lastTs = ts;
    const dt = Math.min(0.05, elapsed);
    if (this.menuScene.active) {
      this.quality.sample(elapsed);
      if (this.audio.enabled) this.updateStorm(dt);
      this.menuScene.update(dt);
      this.menuScene.draw(this.night === 6);
      return;
    }

    // Mantener el último cuadro en pausa, cartas y final, salvo al redimensionar.
    const animating = (this.playing && !this.paused) || this.renderer.jumpscare > 0;
    if (!animating && !this.quality.dirty) return;
    this.update(this.renderer.jumpscare > 0 ? elapsed : dt);
    // Con los ojos cerrados los eventos y el reloj sí avanzan.
    if (this.eyesClosed && !this.renderer.jumpscare) return;
    if (animating) this.quality.sample(elapsed);
    this.renderer.draw({ hourDecimal: this.getHourDecimal(), saturday: this.night === 6 && !this.devPreview });
  }
}
