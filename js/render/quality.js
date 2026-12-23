// La escala ajusta el búfer WebGL y el detalle de la bruma. El HUD y los rayos usan píxeles CSS.
const profiles = {
  eco:  { dpr: 1,   pixels: 786432 },
  auto: { dpr: 1.5, pixels: 2073600 },
  high: { dpr: 2,   pixels: 3686400 },
};

export function pixelRatio(mode, width, height, dpr, scale = 1) {
  const profile = profiles[mode];
  // En pantallas 1× la alta resolución también suaviza bordes por sobremuestreo.
  const native = mode === "high" ? Math.max(1.5, dpr) : dpr;
  return Math.min(native, profile.dpr, Math.sqrt(profile.pixels / (width * height))) * scale;
}

export class RenderQuality {
  constructor(renderer) {
    this.renderer = renderer;
    let mode;
    try { mode = localStorage.getItem("bella-luna-quality"); } catch {}
    this.setMode(mode);
  }

  setMode(mode) {
    this.mode = Object.hasOwn(profiles, mode) ? mode : "auto";
    this.scale = 1;
    this.reset();
    this.resize();
  }

  resize() {
    const { innerWidth: w, innerHeight: h, devicePixelRatio } = window;
    const ratio = pixelRatio(this.mode, w, h, devicePixelRatio || 1, this.scale);
    if (w !== this.width || h !== this.height || ratio !== this.ratio) {
      this.width = w;
      this.height = h;
      this.ratio = ratio;
      this.renderer.setDrawingBufferSize(w, h, ratio);
    }
    this.dirty = true;
  }

  reset() {
    this.time = 0;
    this.frames = 0;
    this.fastWindows = 0;
  }

  sample(seconds) {
    if (this.mode !== "auto" || seconds <= 0 || seconds > 0.2) return;
    this.time += seconds;
    this.frames++;
    if (this.time < 1.5) return;

    // Bajar pronto, recuperar lentamente para evitar oscilaciones.
    const fps = this.frames / this.time;
    this.time = this.frames = 0;
    this.fastWindows = fps > 55 ? this.fastWindows + 1 : 0;
    const step = fps < 43 ? -0.1 : this.fastWindows >= 4 ? 0.1 : 0;
    const next = Math.max(0.7, Math.min(1, Math.round((this.scale + step) * 10) / 10));
    if (next !== this.scale) {
      this.scale = next;
      this.fastWindows = 0;
      this.resize();
    }
  }
}
