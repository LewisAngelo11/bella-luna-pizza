/** Motor de audio con Web Audio API */
import { loadScream } from "./specterScream.js";
import { JUMPSCARE_DURATION } from "./jumpscareTiming.js";

let scream;

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientGain = null;
    this.sfxGain = null;
    this.scareGain = null;
    this.scareSource = null;
    this.ambientNodes = [];
    this._nightTimer = null;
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
    this.ambientGain.gain.value = 0.95;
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

  click() {
    this.tone(880, 0.05, "square", 0.04);
  }

  /** Hoja de papel al pasar / abrir carta o reglamento. */
  paperFlip() {
    if (!this.enabled) return;
    this.noiseBurst(0.12, 0.055, {
      freq: 2400, filter: "bandpass", Q: 0.7, color: "pink",
    });
    setTimeout(() => {
      this.noiseBurst(0.18, 0.07, {
        freq: 1600, filter: "bandpass", Q: 0.55, color: "pink",
      });
    }, 40);
    setTimeout(() => {
      this.noiseBurst(0.1, 0.035, {
        freq: 900, filter: "highpass", Q: 0.5, color: "white",
      });
    }, 90);
  }

  ring() {
    this.tone(740, 0.18, "square", 0.07);
    setTimeout(() => this.tone(880, 0.18, "square", 0.07), 180);
  }

  knock() {
    this.noiseBurst(0.08, 0.18, { freq: 200, filter: "lowpass" });
    this.tone(90, 0.12, "triangle", 0.12);
  }

  drip() {
    this.tone(1200 + Math.random() * 400, 0.04, "sine", 0.025);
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

  /** Viento nocturno + capa grave (loop). Ambientación por defecto. */
  nightWindStart() {
    if (!this.enabled || this._wind) return;
    const t = this._now();
    const buf = this._noiseBuffer(4, "brown");
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 380;
    filter.Q.value = 0.7;

    const g = this.ctx.createGain();
    g.gain.value = 0.14;

    // LFO que mueve el filtro (ráfagas)
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    // Capa de aullido lejano (oscilador muy grave)
    const moan = this.ctx.createOscillator();
    const moanG = this.ctx.createGain();
    const moanF = this.ctx.createBiquadFilter();
    moan.type = "sine";
    moan.frequency.value = 48;
    moanF.type = "lowpass";
    moanF.frequency.value = 90;
    moanG.gain.value = 0.032;
    const moanLfo = this.ctx.createOscillator();
    const moanLfoG = this.ctx.createGain();
    moanLfo.frequency.value = 0.04;
    moanLfoG.gain.value = 12;
    moanLfo.connect(moanLfoG);
    moanLfoG.connect(moan.frequency);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.ambientGain || this.master);
    moan.connect(moanF);
    moanF.connect(moanG);
    moanG.connect(this.ambientGain || this.master);

    src.start(t);
    lfo.start(t);
    moan.start(t);
    moanLfo.start(t);

    this._wind = { src, lfo, moan, moanLfo, g };
    this.ambientNodes.push(src, lfo, moan, moanLfo);
    this._scheduleNightSounds();
  }

  /** Eventos sueltos de noche: grillos, búho, crujidos. */
  _scheduleNightSounds() {
    if (!this.enabled) return;
    const schedule = () => {
      if (!this.enabled || !this._wind) return;
      const roll = Math.random();
      if (roll < 0.35) this._crickets();
      else if (roll < 0.55) this._owl();
      else if (roll < 0.75) this._creak();
      else if (roll < 0.9) this._distantBark();
      else this._windGust();
      const wait = 2800 + Math.random() * 6500;
      this._nightTimer = setTimeout(schedule, wait);
    };
    this._nightTimer = setTimeout(schedule, 1500 + Math.random() * 2000);
  }

  _crickets() {
    const n = 3 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        this.tone(4200 + Math.random() * 900, 0.035, "square", 0.012, Math.random() * 40, this.ambientGain);
      }, i * (55 + Math.random() * 40));
    }
  }

  _owl() {
    this.tone(420, 0.22, "sine", 0.035, 0, this.ambientGain);
    setTimeout(() => this.tone(310, 0.28, "sine", 0.03, -10, this.ambientGain), 260);
  }

  _creak() {
    this.noiseBurst(0.4, 0.06, {
      freq: 280 + Math.random() * 200,
      filter: "bandpass",
      Q: 4,
      color: "pink",
      dest: this.ambientGain,
    });
    this.tone(90 + Math.random() * 40, 0.35, "sawtooth", 0.02, -30, this.ambientGain);
  }

  _distantBark() {
    this.tone(160, 0.15, "triangle", 0.04, 0, this.ambientGain);
    setTimeout(() => this.tone(130, 0.2, "triangle", 0.03, -15, this.ambientGain), 140);
  }

  _windGust() {
    this.noiseBurst(1.2, 0.09, {
      freq: 500,
      filter: "lowpass",
      color: "brown",
      dest: this.ambientGain,
    });
  }

  // Compartir la carga entre partida y visor. Si falla, reintentar al reproducir.
  static prepareJumpscare() {
    return scream ??= loadScream().catch(error => {
      scream = null;
      console.warn("No se pudo preparar el grito del espectro", error);
      return null;
    });
  }

  async jumpscare(elapsed = 0) {
    if (!this.enabled || elapsed >= JUMPSCARE_DURATION) return false;
    this.stopJumpscare();
    const source = this.scareSource = this.ctx.createBufferSource();
    const start = this._now();
    const buffer = await AudioEngine.prepareJumpscare();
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

  /** Arranca la ambientación de turno (viento / noche). */
  startAmbience() {
    this.nightWindStart();
  }

  stopAmbient() {
    if (this._nightTimer) {
      clearTimeout(this._nightTimer);
      this._nightTimer = null;
    }
    this.ambientNodes.forEach((n) => {
      try { n.stop(); } catch (_) {}
    });
    this.ambientNodes = [];
    this._wind = null;
  }
}
