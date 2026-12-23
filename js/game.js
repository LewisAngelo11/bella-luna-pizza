import {
  RULES,
  createCustomerPicker,
  ruleAtService,
  ACTIONS,
  DEATHS,
} from "./rules.js";
import { Renderer } from "./renderer.js";
import { AudioEngine } from "./audio.js";
import { MenuScene, VERSION as MENU_VERSION } from "./menu/MenuScene.js";
import {
  PREVIEW_EVENTS,
  resolvePreviewCustomer,
  listPreviewCustomerIds,
} from "./devPreview.js";

const JUMPSCARE_KEY = "bella-luna-jumpscare";

export class Game {
  constructor(preview = null) {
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
      this.lastTs = 0;
      this.quality.reset();
      this.quality.dirty = true;
    });
    this.audio = new AudioEngine();

    const ver = document.getElementById("menu-version");
    if (ver) ver.textContent = MENU_VERSION;

    this.devPreview = false;
    this._previewIds = [];
    this._previewIndex = 0;
    this.playing = false;
    this.timeMinutes = 22 * 60; // 22:00
    this.endMinutes = 6 * 60 + 24 * 60; // 06:00 next day as absolute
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
    this.servedCount = 0;
    this.refusedCount = 0;
    this.hoverTable6 = false;
    this.lastTs = 0;
    this.dripTimer = 0;
    this.coffeeCooldown = 0;
    this.coffeeReadyAnnounced = true;

    this.briefingOnly = false;
    this.paused = false;
    this.bindUI();
    this.populateRules();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);

    if (preview?.kind === "customer") {
      this.startDevCustomerPreview(preview.id, preview.eventId);
    } else {
      this.showScreen("menu");
      this._bindMenuAmbienceUnlock();
      // En navegadores sin periodos de inactividad, la primera carta prepara la sala.
      window.requestIdleCallback?.(() => this.renderer.prepareRoom());
    }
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
    this.rulesPage = 0;
    const mini = document.getElementById("rules-mini");
    mini.innerHTML = RULES.map((r) => `<li>${r.text}</li>`).join("");
    this.renderRulesPage();
  }

  renderRulesPage() {
    const perPage = 8;
    const page = Math.max(0, Math.min(this.rulesPage ?? 0, Math.ceil(RULES.length / perPage) - 1));
    this.rulesPage = page;
    const start = page * perPage;
    const slice = RULES.slice(start, start + perPage);
    const list = document.getElementById("rules-list");
    list.start = start + 1;
    list.innerHTML = slice.map((r) => `<li>${r.text}</li>`).join("");

    const totalPages = Math.ceil(RULES.length / perPage);
    const label = document.getElementById("rules-page-label");
    const prev = document.getElementById("btn-rules-prev");
    const next = document.getElementById("btn-rules-next");
    if (label) label.textContent = `Página ${page + 1} de ${totalPages}`;
    if (prev) prev.disabled = page <= 0;
    if (next) next.disabled = page >= totalPages - 1;
  }

  bindJumpscareOption() {
    const switches = document.querySelectorAll('input[name="jumpscare"]');
    this.jumpscareEnabled = true;
    try { this.jumpscareEnabled = localStorage.getItem(JUMPSCARE_KEY) !== "off"; } catch {}

    for (const control of switches) {
      control.checked = this.jumpscareEnabled;
      control.onchange = () => {
        this.jumpscareEnabled = control.checked;
        for (const other of switches) other.checked = control.checked;
        try { localStorage.setItem(JUMPSCARE_KEY, control.checked ? "on" : "off"); } catch {}
        if (this.playing && control.checked) AudioEngine.prepareJumpscare();
      };
    }
  }

  bindUI() {
    this.bindJumpscareOption();
    document.getElementById("btn-start").onclick = () => this.playEnterThenBriefing();
    document.getElementById("btn-rules-preview").onclick = () => this.showInstructions();
    document.getElementById("btn-letter-next").onclick = () => this.showScreen("intro");
    document.getElementById("btn-intro-next").onclick = () => {
      if (this.briefingOnly) {
        this.showScreen("menu");
        return;
      }
      this.rulesPage = 0;
      this.renderRulesPage();
      this.updateRulesButtons();
      this.showScreen("rules");
    };
    document.getElementById("btn-rules-prev").onclick = () => {
      const prev = this.rulesPage ?? 0;
      this.rulesPage = prev - 1;
      this.renderRulesPage();
      if (this.rulesPage !== prev) {
        this.ensureAmbience().then(() => this.audio?.paperFlip?.());
      }
    };
    document.getElementById("btn-rules-next").onclick = () => {
      const prev = this.rulesPage ?? 0;
      this.rulesPage = prev + 1;
      this.renderRulesPage();
      if (this.rulesPage !== prev) {
        this.ensureAmbience().then(() => this.audio?.paperFlip?.());
      }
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
      if (this.devPreview) return;
      if (e.code === "Escape") {
        e.preventDefault();
        if (this.paused) this.resumeGame();
        else if (this.playing) this.pauseGame();
        return;
      }
      if (!this.playing || this.paused) return;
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
    this.rulesPage = 0;
    this.renderRulesPage();
    this.updateRulesButtons();
    document.getElementById("screen-pause").classList.remove("active");
    document.getElementById("screen-hud").classList.remove("active");
    document.getElementById("screen-rules").classList.add("active");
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

  showScreen(name) {
    ["menu", "letter", "intro", "rules", "hud", "pause", "end"].forEach((id) => {
      document.getElementById(`screen-${id}`).classList.toggle("active", id === name);
    });
    const onMenu = name === "menu";
    this.menuScene?.setActive(onMenu);
    this.quality.dirty = true;
    this.quality.reset();
    if (onMenu || name === "letter") {
      this.renderer.clearJumpscare();
      this.audio.stopJumpscare();
    }

    // Sonido de papel al abrir carta / instrucciones / reglamento
    if (name === "letter" || name === "intro" || name === "rules") {
      this.ensureAmbience().then(() => this.audio?.paperFlip?.());
    }
  }

  pauseGame() {
    if (!this.playing || this.paused) return;
    this.paused = true;
    this.canvas.style.cursor = "default";
    this.setEyesClosed(false);
    this.renderer?.clearLookHold();
    this.audio?.click?.();
    // Mantener HUD debajo; la pausa se superpone
    document.getElementById("screen-hud").classList.add("active");
    document.getElementById("screen-pause").classList.add("active");
  }

  resumeGame() {
    if (!this.paused) return;
    this.paused = false;
    this.audio?.click?.();
    document.getElementById("screen-pause").classList.remove("active");
    this.showScreen("hud");
  }

  quitToMenu() {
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

  async startShift() {
    await this.audio.init();
    this.audio.resume();
    this.audio.startAmbience();
    // Cargar la toma local al empezar el turno sin bloquear el primer cuadro.
    if (this.jumpscareEnabled) AudioEngine.prepareJumpscare();

    this.playing = true;
    this.paused = false;
    this.timeMinutes = 22 * 60;
    this.fear = 0;
    this.doorLocked = true;
    this.doorAutoNextIn = 0; // se arma al cruzar las 02:00
    this.freezerOpen = false;
    this.freezerKnock = false;
    this.freezerKnockTimer = 25 + Math.random() * 40;
    this.freezerAutoPhase = null;
    this.freezerAutoTimer = 0;
    this.freezerAutoCloseIn = -1;
    this.freezerAutoNextIn = 40 + Math.random() * 45;
    this.ovenOn = true;
    this.ovenOffDeadline = 0;
    this.ovenEventTimer = 45 + Math.random() * 50;
    this.coffeeCooldown = 0;
    this.coffeeReadyAnnounced = true;
    this.syncCoffeeReadyLight();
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
    this.eyesClosed = false;
    this.eyesClosedNeeded = false;
    this.currentCustomer = null;
    this.pickCustomer = createCustomerPicker();
    this.customerAttendTimer = 0;
    this.customerAttendTicks = 0;
    this.customerQueueTimer = 6;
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
    this.servedCount = 0;
    this.refusedCount = 0;
    this.renderer.setCustomer(null);
    this.hideCustomerPanel();
    this.hidePhone();
    document.getElementById("eyes-closed").classList.add("hidden");
    document.getElementById("rules-panel").classList.remove("open");
    this.updateFearUI();
    this.updateClockUI();
    this.showScreen("hud");
    this.showInfo("Turno iniciado. Toca/click objetos para interactuar. Gira para ver la cocina.", 4);
  }

  toggleRulesPanel() {
    document.getElementById("rules-panel").classList.toggle("open");
    this.audio.click();
  }

  setEyesClosed(v) {
    if (!this.playing) return;
    this.eyesClosed = v;
    document.getElementById("eyes-closed").classList.toggle("hidden", !v);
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

  /** Café del turno: +10% cordura; se recarga sola tras el cooldown. */
  useCoffee() {
    if (!this.playing || this.paused || this.isLookingBehind()) return;
    this.audio.click();
    if ((this.coffeeCooldown ?? 0) > 0) {
      const sec = Math.ceil(this.coffeeCooldown);
      this.showInfo(`La cafetera se está recargando… (${sec}s)`);
      return;
    }
    this.coffeeCooldown = 45;
    this.coffeeReadyAnnounced = false;
    this.addFear(-10);
    this.syncCoffeeReadyLight();
    this.showInfo("Un café corto. El turno pesa un poco menos. (+10% cordura)");
  }

  syncCoffeeReadyLight() {
    const light = this.renderer?.coffeeReadyLight;
    if (!light?.material) return;
    const ready = (this.coffeeCooldown ?? 0) <= 0;
    light.material.emissiveIntensity = ready ? 0.85 : 0.12;
    light.material.color.setHex(ready ? 0xff4422 : 0x4a3030);
    light.material.emissive.setHex(ready ? 0xcc2200 : 0x221010);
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
   * Advertencia urgente. No interrumpe otra advertencia activa: entra en cola.
   * zone: "kitchen" | "front"
   * eventId + isActive: si el jugador ya resolvió el evento, no se muestra al salir de cola.
   */
  showWarning(text, { zone = "front", eventId = null, isActive = null, dur = 3.2 } = {}) {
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
      this.enqueueWarning(item);
      return;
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
  }

  hideWarningBanner() {
    document.getElementById("event-banner")?.classList.add("hidden");
    this.warnBanner.timer = 0;
    this.warnBanner.zone = null;
    this.warnBanner.eventId = null;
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
    document.getElementById("customer-panel").classList.add("hidden");
    document.getElementById("action-buttons").innerHTML = "";
    this.syncLookPadLift();
  }

  hidePhone() {
    document.getElementById("phone-ui").classList.add("hidden");
    this.syncLookPadLift();
  }

  spawnCustomer() {
    if (this.currentCustomer || this.phoneActive) return;

    const witching = this.isWitchingHour();
    const customer = this.pickCustomer(this.getDisplayHour(), this.fear);
    this.currentCustomer = customer;
    this.customerAttendTimer = 0;
    this.customerAttendTicks = 0;
    this.renderer.setCustomer(customer);
    this.showCustomerUI(customer);
    this.audio.customerEnter();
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

  showCustomerUI(customer) {
    const panel = document.getElementById("customer-panel");
    panel.classList.remove("hidden");
    document.getElementById("customer-label").textContent = customer.label;
    document.getElementById("customer-desc").textContent = customer.desc;
    document.getElementById("customer-order").textContent = customer.order;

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
      if (!customer.traits.claimsManager) {
        const refresh = document.createElement("button");
        refresh.className = "btn small preview-order";
        refresh.textContent = "↻ Otro pedido";
        refresh.onclick = () => {
          const next = resolvePreviewCustomer(customer.id, customer.eventId);
          customer.order = next.order;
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
        btn.textContent = `${a.icon} ${a.label}`;
        btn.onclick = () => this.resolveCustomer(key);
      }
      box.appendChild(btn);
    });
    panel.scrollTop = 0;
    this.syncLookPadLift();
  }

  resolveCustomer(action) {
    if (this.devPreview) return;
    const c = this.currentCustomer;
    if (!c) return;
    this.audio.click();

    const rule = ruleAtService(c, this.getDisplayHour());
    const wasQuick = this.customerAttendTicks === 0;

    if (action === rule.correct) {
      if (action === "refuse" || action === "serve_lookaway" || action === "serve_garlic") {
        this.refusedCount++;
        this.showInfo(c.anomaly ? "Hiciste lo correcto. Se va… despacio." : "Pedido atendido.");
      } else {
        this.servedCount++;
        this.showInfo("Pedido servido. El horno crepita.");
      }
      // Atender en menos de 5 s → +5% cordura
      if (wasQuick) this.addFear(-5);
      this.clearCustomer();
    } else {
      if (c.anomaly && rule.wrongDeath) {
        this.die("customer", rule.wrongDeath, `Regla relacionada: ${rule.ruleBroken || "juicio"}`);
      } else {
        this.showInfo("Eso no era lo que pedían… sientes que algo se tensa en el aire.");
        this.addFear(18);
        if (this.playing) this.flashDamage();
        this.clearCustomer();
      }
    }
  }

  clearCustomer() {
    this.currentCustomer = null;
    this.customerAttendTimer = 0;
    this.customerAttendTicks = 0;
    this.renderer.setCustomer(null);
    this.hideCustomerPanel();
    this.customerQueueTimer = this.nextCustomerDelay();
  }

  startPhone() {
    if (this.phoneActive || this.currentCustomer) return;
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

  /** 22:00–23:00: solo clientes normales, sin rarezas ambientales */
  isCalmHour() {
    return this.getDisplayHour() === 22;
  }

  /** 03:00–04:00: solo anomalías + presión ambiental alta */
  isWitchingHour() {
    return this.getDisplayHour() === 3;
  }

  /** Multiplicador de cadencia de eventos raros (solo afecta countdowns) */
  eventPressure() {
    let p = this.isWitchingHour() ? 2.6 : 1;
    // ≤50% cordura → eventos un 5% más frecuentes
    if (this.fear >= 50) p *= 1.05;
    return p;
  }

  /** Intervalos más cortos en la hora bruja */
  nextFlickerDelay() {
    return this.isWitchingHour()
      ? 8 + Math.random() * 12
      : 30 + Math.random() * 45;
  }

  nextOvenDelay() {
    return this.isWitchingHour()
      ? 10 + Math.random() * 16
      : 40 + Math.random() * 55;
  }

  nextFreezerAutoDelay() {
    return this.isWitchingHour()
      ? 8 + Math.random() * 14
      : 35 + Math.random() * 50;
  }

  nextDoorAutoDelay(afterManualClose = false) {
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
    const m = minute % (24 * 60);
    const hh = String(Math.floor(m / 60)).padStart(2, "0");
    const mm = String(Math.floor(m % 60)).padStart(2, "0");
    document.getElementById("clock").textContent = `${hh}:${mm}`;
  }

  flashDamage({ spectral = false } = {}) {
    const el = document.getElementById("blood-flash");
    el.classList.toggle("spectral", spectral);
    el.classList.add("on");
    setTimeout(() => el.classList.remove("on"), 700);
  }

  die(kind, customMsg, customDetail) {
    if (this.devPreview) return;
    // Abrir ojos antes de cortar el turno (setEyesClosed no actúa si !playing)
    this.setEyesClosed(false);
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

    const d = DEATHS[kind] || DEATHS.fear;
    const title = document.getElementById("end-title");
    document.getElementById("screen-end").classList.toggle("simple-loss", !this.jumpscareEnabled);
    title.textContent = this.jumpscareEnabled ? d.title : "Perdiste";
    title.classList.remove("win");
    document.getElementById("end-message").textContent = customMsg || d.message;
    document.getElementById("end-detail").textContent = customDetail || d.detail;

    if (!this.jumpscareEnabled) {
      document.getElementById("blood-flash").classList.remove("on", "spectral");
      this.showScreen("end");
      return;
    }

    this.audio.jumpscare();
    this.renderer.triggerJumpscare();
    this.flashDamage({ spectral: true });
    setTimeout(() => this.showScreen("end"), 900);
  }

  win() {
    this.playing = false;
    this.paused = false;
    document.getElementById("screen-pause").classList.remove("active");
    this.audio.winChime();
    const d = DEATHS.win;
    document.getElementById("screen-end").classList.remove("simple-loss");
    const title = document.getElementById("end-title");
    title.textContent = d.title;
    title.classList.add("win");
    document.getElementById("end-message").textContent = d.message;
    document.getElementById("end-detail").textContent =
      `${d.detail} Atendiste ${this.servedCount} pedidos y rechazaste ${this.refusedCount} amenazas.`;
    this.showScreen("end");
  }

  update(dt) {
    if (this.devPreview) {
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
      this.renderer.update(dt, {
        flickerIntensity: this.paused ? 0.08 : 0.05,
        lookingTable6: false,
        doorLocked: this.doorLocked ?? true,
        freezerKnock: false,
        freezerOpen: this.freezerOpen ?? false,
        ovenOn: this.ovenOn !== false,
        hourDecimal: this.playing ? this.getHourDecimal() : 23,
        hoverTable6: false,
      });
      return;
    }

    // 8 horas de turno (~22:00→06:00) en ~4.5 minutos reales
    const timeScale = 1.8;
    this.timeMinutes += dt * timeScale;

    // victoria a las 6:00
    if (this.timeMinutes >= 24 * 60 + 6 * 60) {
      this.win();
      return;
    }

    this.updateClockUI();

    if ((this.coffeeCooldown ?? 0) > 0) {
      this.coffeeCooldown = Math.max(0, this.coffeeCooldown - dt);
      if (this.coffeeCooldown <= 0 && !this.coffeeReadyAnnounced) {
        this.syncCoffeeReadyLight();
        this.coffeeReadyAnnounced = true;
        this.showInfo("La cafetera está lista otra vez.", 2.2);
      }
    }

    // Mesa 6
    if (this.lookingTable6 && !this.eyesClosed) {
      this.table6Timer += dt;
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
    const calm = this.isCalmHour();
    const pressure = this.eventPressure();

    // A partir de las 02:00 puede abrirse sola (más a menudo 03:00–04:00)
    if (past2) {
      if (this.doorLocked) {
        if (this.doorAutoNextIn <= 0) {
          this.doorAutoNextIn = this.nextDoorAutoDelay(false);
        } else {
          this.doorAutoNextIn -= dt * pressure;
          if (this.doorAutoNextIn <= 0) {
            this.doorLocked = false;
            this.eventCooldown = 0;
            this.audio.noiseBurst?.(0.25, 0.07, {
              freq: 220, filter: "lowpass", color: "brown",
            });
            this.addFear(10); // evento auto → −10% cordura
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

    if (past2 && !this.doorLocked) {
      this.eventCooldown += dt;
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
      this.ovenEventTimer -= dt * pressure;
      if (this.ovenEventTimer <= 0) {
        this.ovenOn = false;
        this.ovenOffDeadline = 5;
        this.renderer.setOvenOn(false);
        this.audio.noiseBurst?.(0.35, 0.1, { freq: 180, filter: "lowpass", color: "brown" });
        this.addFear(10); // evento auto → −10% cordura
        if (!this.playing) return;
        this.showWarning("¡El horno se apagó!", {
          zone: "kitchen",
          eventId: "oven_off",
          isActive: () => !this.ovenOn && this.ovenOffDeadline > 0,
        });
      }
    } else if (!this.ovenOn && this.ovenOffDeadline > 0) {
      this.ovenOffDeadline -= dt;
      if (this.ovenOffDeadline <= 0) {
        this.die("oven_cold");
        return;
      }
    }

    // —— Congelador: auto-apertura y golpes NUNCA a la vez (mín. 5 s entre ellos) ——
    if (!calm && !this.freezerAutoPhase && !this.freezerKnock && !this.freezerOpen) {
      this.freezerAutoNextIn -= dt * pressure;
      if (this.freezerAutoNextIn <= 0) {
        this.freezerOpen = true;
        this.renderer.setFreezerOpen(true);
        this.freezerAutoPhase = "grace";
        this.freezerAutoTimer = 5;
        this.freezerAutoCloseIn = Math.random() < 0.55 ? 1.2 + Math.random() * 3.5 : -1;
        // Empujar golpes para que no coincidan
        this.freezerKnockTimer = Math.max(this.freezerKnockTimer, 5 + Math.random() * 3);
        this.audio.noiseBurst?.(0.2, 0.08, { freq: 320, filter: "bandpass", Q: 2, color: "pink" });
        this.addFear(10); // evento auto → −10% cordura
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
    if (!calm && !this.freezerKnock && !this.freezerAutoPhase && !this.freezerOpen) {
      this.freezerKnockTimer -= dt * pressure;
      if (this.freezerKnockTimer <= 0) {
        this.freezerKnock = true;
        this._knockLeft = 8 + Math.random() * 6;
        this.freezerAutoNextIn = Math.max(this.freezerAutoNextIn, 5 + Math.random() * 3);
        this.showWarning("…golpes sordos desde el congelador.", {
          zone: "front",
          eventId: "freezer_knock",
          isActive: () => this.freezerKnock,
        });
        this.audio.knock();
      }
    } else if (this.freezerKnock) {
      if (Math.random() < (this.isWitchingHour() ? 0.08 : 0.04)) this.audio.knock();
      this._knockLeft -= dt;
      if (this._knockLeft <= 0) {
        this.freezerKnock = false;
        this.freezerKnockTimer = this.isWitchingHour()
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

    // Flicker de luces (pausado 22:00–23:00; más frecuente 03:00–04:00)
    if (!calm) {
      this.flickerTimer -= dt * pressure;
      if (this.flickerTimer <= 0 && this.flickerIntensity === 0) {
        this.flickerIntensity = 1;
        this.addFear(10); // luces → −10% cordura
        if (!this.playing) return;
        this.eyesClosedNeeded = true;
        this._flickerLeft = 3.5 + Math.random() * 1.5;
        this.showWarning("Las luces parpadean. Cierra los ojos.", {
          zone: "front",
          eventId: "flicker",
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
        this.eyesClosedNeeded = false;
        this._flickerUnsafe = 0;
        this.flickerTimer = this.nextFlickerDelay();
        this.clearWarningEvent("flicker");
        if (this.eyesClosed) this.showInfo("Las luces se estabilizan. Puedes abrir los ojos.");
      }
    }

    // Teléfono
    if (!this.phoneActive) {
      this.phoneNextIn -= dt;
      if (this.phoneNextIn <= 0) this.startPhone();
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

    // Clientes: cada 5 s de espera → −10% cordura; atender <5 s → +5%
    if (this.currentCustomer) {
      this.customerAttendTimer += dt;
      while (this.customerAttendTimer >= 5) {
        this.customerAttendTimer -= 5;
        this.customerAttendTicks += 1;
        this.addFear(10);
        if (!this.playing) return;
        this.showInfo("La espera te desgasta… (−10% cordura)", 2.2);
      }
    } else if (!this.phoneActive) {
      this.customerQueueTimer -= dt;
      if (this.customerQueueTimer <= 0) this.spawnCustomer();
      if (!this.playing) return;
    }

    // ambient
    this.dripTimer -= dt;
    if (this.dripTimer <= 0) {
      this.audio.drip();
      this.dripTimer = 2 + Math.random() * 5;
    }

    this.updateBanners(dt);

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
    else if (this.isWitchingHour()) message = "Las tres. Todo empuja a la vez.";
    else if (hour >= 0 && hour < 4) message = "La lluvia no debería sonar así.";
    else if (calm) message = "Turno tranquilo. Todavía.";
    else message = "Huele a orégano y a algo más viejo.";

    if (note.textContent !== message) note.textContent = message;
    const status = document.getElementById("shift-status");
    const label =
      this.isWitchingHour()
        ? "LAS TRES"
        : hour >= 0 && hour < 6
          ? "MADRUGADA"
          : "ABIERTO";

    if (status.textContent !== label) status.textContent = label;

    this.renderer.update(dt, {
      flickerIntensity: this.flickerIntensity,
      lookingTable6: this.lookingTable6,
      doorLocked: this.doorLocked,
      freezerKnock: this.freezerKnock,
      freezerOpen: this.freezerOpen,
      ovenOn: this.ovenOn,
      hourDecimal: this.getHourDecimal(),
      hoverTable6: this.hoverTable6,
    });
  }

  loop(ts) {
    requestAnimationFrame(this.loop);
    if (document.hidden) return;
    const elapsed = (ts - (this.lastTs || ts)) / 1000;
    this.lastTs = ts;
    const dt = Math.min(0.05, elapsed);
    if (this.menuScene.active) {
      this.quality.sample(elapsed);
      this.menuScene.update(dt);
      this.menuScene.draw();
      return;
    }

    // Mantener el último cuadro en pausa, cartas y final, salvo al redimensionar.
    const animating = (this.playing && !this.paused) || this.renderer.jumpscare > 0;
    if (!animating && !this.quality.dirty) return;
    this.update(dt);
    // Con los ojos cerrados los eventos y el reloj sí avanzan.
    if (this.eyesClosed && !this.renderer.jumpscare) return;
    if (animating) this.quality.sample(elapsed);
    this.renderer.draw({ hourDecimal: this.getHourDecimal() });
  }
}
