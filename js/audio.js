/** Motor de audio con Web Audio API */
import { loadScream } from "./specterScream.js";
import { JUMPSCARE_DURATION } from "./jumpscareTiming.js";

import { DRAWER_OPEN, DRAWER_CLOSED } from "./registerTiming.js";

let scream;
let roar;

async function loadRoar() {
  const response = await fetch(new URL("../assets/audio/velkhareth.mp3", import.meta.url));
  if (!response.ok) throw new Error("No se pudo cargar la voz de Velkhareth");
  const decoder = new OfflineAudioContext(1, 1, 32000);
  return decoder.decodeAudioData(await response.arrayBuffer());
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientGain = null;
    this.menuWeather = false;
    this.sfxGain = null;
    this.scareGain = null;
    this.scareSource = null;
    this.weather = new Map();
    this.enabled = false;
  }

  async init(context = null) {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = context ?? new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.4;
    this.master.connect(this.ctx.destination);

    this.ambientGain = this.ctx.createGain();
    this.weatherFilter = this.ctx.createBiquadFilter();
    this.weatherFilter.type = "lowpass";
    this.weatherFilter.Q.value = -3;
    this.weatherFilter.connect(this.ambientGain);
    this.setMenuWeather(this.menuWeather, this.ctx.currentTime, true);
    this.ambientGain.connect(this.master);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.7;
    this.sfxGain.connect(this.master);

    // El grito ya incluye la voz y los ecos con el pico limitado.
    this.scareGain = this.ctx.createGain();
    this.scareGain.gain.value = 2;
    this.scareGain.connect(this.master);

    this.enabled = true;
  }

  resume() {
    if (this.ctx?.state === "suspended") this.ctx.resume();
  }

  _now() {
    return this.ctx.currentTime;
  }

  tone(freq, dur = 0.15, type = "sine", gain = 0.08, detune = 0, dest = null) {
    if (!this.enabled) return;
    const t = this._now();
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    o.detune.value = detune;
    g.gain.setValueAtTime(Math.max(0.0001, gain), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(dest || this.sfxGain || this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Ruido de un disparo (no loop). */
  _noiseBuffer(dur, color = "white") {
    const sr = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sr * dur));
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      let n = Math.random() * 2 - 1;
      if (color === "brown") {
        last = (last + 0.02 * n) / 1.02;
        n = last * 3.5;
      } else if (color === "pink") {
        last = 0.98 * last + 0.02 * n;
        n = last * 2.5;
      }
      data[i] = Math.max(-1, Math.min(1, n));
    }
    return buf;
  }

  noiseBurst(dur = 0.2, gain = 0.12, opts = {}) {
    if (!this.enabled) return;
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = opts.filter || "bandpass";
    f.frequency.value = opts.freq ?? 800;
    f.Q.value = opts.Q ?? 1;
    src.buffer = this._noiseBuffer(dur, opts.color || "white");
    const t = this._now();
    g.gain.setValueAtTime(Math.max(0.0001, gain), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(opts.dest || this.sfxGain || this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  // El golpe, la risa y sus ecos comparten una pista estéreo ya mezclada.
  prepareShadow() {
    if (!this.enabled) return;
    return this.shadowLoad ??= fetch(new URL("../assets/audio/velkhareth-shadow.mp3", import.meta.url))
      .then(response => {
        if (!response.ok) throw new Error("Audio de sombra no disponible");
        return response.arrayBuffer();
      })
      .then(data => this.ctx.decodeAudioData(data))
      .then(buffer => { this.shadowBuffer = buffer; })
      .catch(error => {
        this.shadowLoad = null;
        console.warn("No se pudo preparar la risa de Velkhareth", error);
      });
  }

  prepareCounterSounds() {
    if (!this.enabled) return;
    this.counterSounds ??= {};
    return Promise.all(["growl", "laugh"].map(cue => {
      return this.counterSounds[cue] ??= fetch(new URL(`../assets/audio/counter-${cue}.mp3`, import.meta.url))
        .then(response => {
          if (!response.ok) throw new Error(String(response.status));
          return response.arrayBuffer();
        })
        .then(data => this.ctx.decodeAudioData(data))
        .catch(error => {
          delete this.counterSounds[cue];
          console.warn("No se pudo cargar el sonido del mostrador", cue, error);
        });
    }));
  }

  stopCounterSound() {
    this.counterCue = null;
    this.counterGrowl?.source.stop();
    this.counterGrowl = null;
    this.counterSource?.stop();
    this.counterSource = null;
  }

  fadeCounterGrowl(seconds) {
    this.counterCue = null;
    if (!this.counterGrowl) return;
    const { source, gain } = this.counterGrowl;
    const now = this._now();
    gain.gain.setValueAtTime(1, now);
    gain.gain.linearRampToValueAtTime(0, now + seconds);
    source.stop(now + seconds);
  }

  async counterSound(cue, offset = 0) {
    if (!this.enabled) return;
    if (!this.counterSounds?.[cue]) this.prepareCounterSounds();
    const now = this._now();
    if (cue === "growl") this.stopCounterSound();
    const request = this.counterCue = Symbol(cue);
    const buffer = await this.counterSounds[cue];
    if (!buffer || request !== this.counterCue) return;
    const delay = offset + this._now() - now;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    if (cue === "growl") {
      // La toma tiene un ataque único y tres segundos de fondo con extremos empalmados.
      source.loop = true;
      source.loopStart = 2;
      source.loopEnd = 5;
      const gain = this.ctx.createGain();
      source.connect(gain).connect(this.sfxGain);
      this.counterGrowl = { source, gain };
      source.start(0, delay < 5 ? delay : 2 + (delay - 2) % 3);
      return;
    }
    if (delay >= buffer.duration) return;
    this.counterSource = source;
    source.connect(this.sfxGain);
    source.start(0, delay);
  }

  shadowPass(direction, duration) {
    if (!this.enabled) return;
    if (!this.shadowBuffer) {
      this.prepareShadow();
      this.noiseBurst(.4, .32, { freq: 540 });
      this.tone(82, .6, "triangle", .45);
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Al repetir la prueba manual, evitar que se acumulen las risas.
    this.shadowSource?.stop();
    const source = this.shadowSource = ctx.createBufferSource();
    source.buffer = this.shadowBuffer;
    source.playbackRate.value = .93 + Math.random()*.14;
    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(-.52*direction, now);
    pan.pan.linearRampToValueAtTime(.64*direction, now + duration*.48);
    pan.pan.linearRampToValueAtTime(0, now + duration);
    source.connect(pan).connect(this.sfxGain);
    source.start(now);
  }

  cashRegister() {
    if (!this.enabled) return;
    const now = this._now();
    // Pestillo, deslizamiento del cajón y campanilla metálica.
    this.noiseBurst(.075, .34, { freq: 2350 });
    this.noiseBurst(.31, .19, { freq: 540 });
    for (const [delay, hz, duration, level] of [
      [0, 175, .09, .17], [.075, 1250, .82, .18], [.075, 1262, .61, .07],
      [.075, 3120, .29, .05], [DRAWER_OPEN, 135, .14, .13], [.21, 2030, .23, .045],
      [DRAWER_CLOSED, 112, .13, .16], [DRAWER_CLOSED, 790, .055, .08],
      [DRAWER_CLOSED + .014, 1860, .07, .035],
    ]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + delay;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(level, t + .003);
      gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
      osc.connect(gain).connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + duration);
    }
    // Si el navegador bloquea el audio, la animación usa el tiempo de juego.
    if (this.ctx.state === "running") return () => this.ctx.currentTime - now;
  }

  click() {
    this.tone(880, 0.05, "square", 0.04);
  }

  /** Hoja de papel al pasar / abrir carta o reglamento. */
  paperFlip(volume = 1) {
    if (!this.enabled) return;
    const ctx = this.ctx;
    if (!this.paperBuffer) {
      const rate = 24000;
      this.paperBuffer = ctx.createBuffer(1, Math.round(.36 * rate), rate);
      const samples = this.paperBuffer.getChannelData(0);
      let slow = 0;
      let fast = 0;
      for (let i = 0; i < samples.length; i++) {
        const t = i / rate;
        const noise = Math.random()*2-1;
        slow += .13*(noise-slow);
        fast += .62*(noise-fast);
        const lift = .24*Math.exp(-((t-.047)**2)/.00061);
        const sweep = .5*Math.exp(-((t-.15)**2)/.0033);
        const settle = .27*Math.exp(-((t-.254)**2)/.00021)
          + .12*Math.exp(-((t-.29)**2)/.00017);
        const flutter = .7+.18*Math.sin(t*263)+.1*Math.sin(t*587);
        const fade = Math.min(1,t*125,(.36-t)*45);
        samples[i] = (fast-slow)*(lift+sweep*flutter+settle)*fade;
      }
    }
    const source = ctx.createBufferSource();
    const level = ctx.createGain();
    source.buffer = this.paperBuffer;
    source.playbackRate.value = .94+Math.random()*.12;
    level.gain.value = .68 * volume;
    source.connect(level).connect(this.sfxGain);
    source.start();
  }

  ring() {
    this.tone(740, 0.18, "square", 0.07);
    setTimeout(() => this.tone(880, 0.18, "square", 0.07), 180);
  }

  knock() {
    this.noiseBurst(0.08, 0.18, { freq: 200, filter: "lowpass" });
    this.tone(90, 0.12, "triangle", 0.12);
  }

  /**
   * Acercamiento a la puerta del menú (~2.8 s):
   * viento que crece, pasos en el estacionamiento, zumbido del neón y llegada.
   */
  menuApproach(duration = 2.85) {
    if (!this.enabled || !this.ctx) return;
    this.resume();
    const t0 = this._now();
    const dur = Math.max(1.5, duration);

    // Viento / whoosh que aumenta al acercarse
    {
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer(dur + 0.4, "brown");
      const f = this.ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(220, t0);
      f.frequency.exponentialRampToValueAtTime(520, t0 + dur * 0.75);
      f.frequency.exponentialRampToValueAtTime(280, t0 + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.exponentialRampToValueAtTime(0.16, t0 + dur * 0.55);
      g.gain.exponentialRampToValueAtTime(0.22, t0 + dur * 0.85);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur + 0.25);
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxGain || this.master);
      src.start(t0);
      src.stop(t0 + dur + 0.3);
    }

    // Drone grave (tensión / caminar de noche)
    {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = this.ctx.createBiquadFilter();
      o.type = "sine";
      o.frequency.setValueAtTime(46, t0);
      o.frequency.linearRampToValueAtTime(58, t0 + dur);
      f.type = "lowpass";
      f.frequency.value = 110;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.exponentialRampToValueAtTime(0.05, t0 + dur * 0.4);
      g.gain.exponentialRampToValueAtTime(0.07, t0 + dur * 0.9);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur + 0.2);
      o.connect(f);
      f.connect(g);
      g.connect(this.sfxGain || this.master);
      o.start(t0);
      o.stop(t0 + dur + 0.25);
    }

    // Zumbido del neón acercándose
    {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = "sawtooth";
      o.frequency.value = 118;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.exponentialRampToValueAtTime(0.012, t0 + dur * 0.5);
      g.gain.exponentialRampToValueAtTime(0.028, t0 + dur * 0.9);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur + 0.15);
      const f = this.ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 240;
      f.Q.value = 4;
      o.connect(f);
      f.connect(g);
      g.connect(this.sfxGain || this.master);
      o.start(t0 + dur * 0.2);
      o.stop(t0 + dur + 0.2);
    }

    // Pasos en asfalto húmedo (ritmo de caminata)
    const stepTimes = [0.28, 0.62, 0.96, 1.28, 1.58, 1.88, 2.14, 2.38, 2.58];
    stepTimes.forEach((at, i) => {
      if (at > dur - 0.15) return;
      const delay = Math.max(0, (at - 0.02) * 1000);
      setTimeout(() => {
        if (!this.enabled) return;
        const vol = 0.055 + Math.min(0.07, i * 0.007);
        this.noiseBurst(0.09, vol, {
          freq: 95 + (i % 2) * 25,
          filter: "lowpass",
          color: "brown",
        });
        setTimeout(() => {
          this.noiseBurst(0.06, vol * 0.35, {
            freq: 180,
            filter: "bandpass",
            Q: 1.2,
            color: "pink",
          });
        }, 40);
      }, delay);
    });

    // Llegada a la puerta: madera / cristal + golpe suave
    setTimeout(() => {
      if (!this.enabled) return;
      this.noiseBurst(0.35, 0.1, {
        freq: 380,
        filter: "bandpass",
        Q: 2.2,
        color: "pink",
      });
      this.tone(160, 0.35, "triangle", 0.04, -18);
      setTimeout(() => {
        this.noiseBurst(0.12, 0.12, { freq: 110, filter: "lowpass", color: "brown" });
        this.tone(90, 0.22, "sine", 0.035);
      }, 120);
    }, Math.max(0, (dur - 0.35) * 1000));
  }

  /** Cliente entra: timbre + puerta + paso. */
  customerEnter() {
    if (!this.enabled) return;
    // Timbre de puerta
    this.tone(980, 0.12, "triangle", 0.09);
    setTimeout(() => this.tone(1310, 0.18, "triangle", 0.08), 90);
    // Chirrido de puerta
    setTimeout(() => {
      this.noiseBurst(0.35, 0.1, { freq: 450, filter: "bandpass", Q: 2, color: "pink" });
      this.tone(180, 0.28, "sawtooth", 0.045, -20);
    }, 120);
    // Pasos suaves
    setTimeout(() => this.noiseBurst(0.07, 0.08, { freq: 120, filter: "lowpass" }), 320);
    setTimeout(() => this.noiseBurst(0.06, 0.07, { freq: 100, filter: "lowpass" }), 480);
    setTimeout(() => this.noiseBurst(0.08, 0.09, { freq: 140, filter: "lowpass" }), 640);
  }

  // Compartir la carga entre partida y visor. Si falla, reintentar al reproducir.
  static prepareJumpscare(trueForm = false) {
    if (trueForm) {
      return roar ??= loadRoar().catch(error => {
        roar = null;
        console.warn("No se pudo preparar el rugido de Velkhareth", error);
        return null;
      });
    }
    return scream ??= loadScream().catch(error => {
      scream = null;
      console.warn("No se pudo preparar el grito del espectro", error);
      return null;
    });
  }

  async jumpscare(elapsed = 0, trueForm = false) {
    if (!this.enabled || elapsed >= JUMPSCARE_DURATION) return false;
    this.stopJumpscare();
    const source = this.scareSource = this.ctx.createBufferSource();
    const start = this._now();
    const buffer = await AudioEngine.prepareJumpscare(trueForm);
    if (this.scareSource !== source) return false;
    const now = this._now();
    const offset = elapsed + (now - start);
    // La cola puede continuar sobre la derrota, pero no arrancar por sí sola.
    if (!buffer || !this.enabled || this.ctx.state === "closed" || offset >= JUMPSCARE_DURATION) {
      this.scareSource = null;
      return false;
    }
    source.buffer = buffer;
    source.connect(this.scareGain);
    source.onended = () => {
      if (this.scareSource === source) this.scareSource = null;
    };
    source.start(now, offset);
    return true;
  }

  stopJumpscare() {
    const source = this.scareSource;
    this.scareSource = null;
    // Una fuente que aún está esperando la carga no ha llamado a start().
    if (source?.buffer) source.stop();
  }

  winChime() {
    [523, 659, 784].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.35, "sine", 0.08), i * 160);
    });
  }

  // Las ventanas amortiguan los agudos de la lluvia dentro del local.
  setMenuWeather(onMenu, at = this.ctx?.currentTime, immediate = false) {
    this.menuWeather = onMenu;
    if (!this.ambientGain) return;
    const volume = onMenu ? 1.45 : 0.65;
    const cutoff = onMenu ? 18000 : 2100;
    if (immediate) {
      this.ambientGain.gain.value = volume;
      this.weatherFilter.frequency.value = cutoff;
    } else {
      this.ambientGain.gain.setTargetAtTime(volume, at, 0.4);
      this.weatherFilter.frequency.setTargetAtTime(cutoff, at, 0.32);
    }
  }

  thunder(strength) {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.rumble ??= this._noiseBuffer(5, "brown");
    // Frente del trueno y ecos más graves que llegan desde distintas distancias.
    for (let i = 0; i < 4; i++) {
      const source = ctx.createBufferSource();
      source.buffer = this.rumble;
      source.playbackRate.value = .76 + Math.random() * .28;
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const t = now + i * (.38 + Math.random() * .18);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(i ? 160 : 220 + 550 * strength, t);
      filter.frequency.exponentialRampToValueAtTime(78, t + 1.6);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(.64 * strength / (1 + .48*i), t + (i ? .23 : .045));
      gain.gain.exponentialRampToValueAtTime(.0001, t + 2.8);
      source.connect(filter).connect(gain).connect(this.ambientGain);
      source.start(t, Math.random());
      source.stop(t + 2.85);
    }
  }

  // Dos bucles independientes de 17 y 23 s. Las entradas repetidas desde el
  // menú y el turno comparten tanto las cargas pendientes como las pistas.
  startAmbience() {
    if (!this.enabled) return;
    return Promise.all([
      this._weatherLayer("rain", 0.13, 1.3),
      this._weatherLayer("wind", 0.15, 2.5),
    ]);
  }

  async _weatherLayer(name, level, fade) {
    if (this.weather.has(name)) return;
    const source = this.ctx.createBufferSource();
    this.weather.set(name, source);
    try {
      const url = new URL(`../assets/audio/${name}.mp3`, import.meta.url);
      const response = await fetch(url);
      if (!response.ok) throw new Error(String(response.status));
      const buffer = await this.ctx.decodeAudioData(await response.arrayBuffer());
      if (this.weather.get(name) !== source) return;
      if (!this.enabled || this.ctx.state === "closed") {
        this.weather.delete(name);
        return;
      }
      const gain = this.ctx.createGain();
      const now = this._now();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(level, now + fade);
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      gain.connect(this.weatherFilter);
      source.start(now);
    } catch (error) {
      if (this.weather.get(name) === source) this.weather.delete(name);
      console.warn("No se pudo cargar el ambiente", name, error);
    }
  }

  stopAmbient() {
    for (const source of this.weather.values()) {
      if (source.buffer) source.stop();
    }
    this.weather.clear();
  }
}
