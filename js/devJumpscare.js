import * as THREE from "three";
import { AudioEngine } from "./audio.js";
import { pixelRatio } from "./render/quality.js";
import { JUMPSCARE_DURATION, SCREAM_DURATION, JUMPSCARE_AUDIO_DURATION } from "./jumpscareTiming.js";
import { poseJumpscare, restJumpscare, setupJumpscare } from "./render/entities/jumpscare.js";

export function showJumpscarePreview() {
  const app = document.getElementById("app");
  app.className = "scare-preview";
  app.innerHTML = `
    <header>
      <div><p>Bella Luna Pizza · Desarrollo</p><h1>Jumpscare</h1></div>
      <a class="btn small" href="./">Volver al menú <kbd>Esc</kbd></a>
    </header>
    <main>
      <canvas aria-label="Espectro del jumpscare en 3D"></canvas>
      <div id="blood-flash" class="spectral"></div>
      <span role="status">Modelo estático</span>
      <time></time>
      <div class="scare-progress"></div>
    </main>
    <footer>
      <button class="btn primary" id="scare-play">Reproducir animación</button>
      <button class="btn" id="scare-sound" aria-pressed="false">Activar sonido</button>
      <p>Sonido desactivado</p>
    </footer>`;

  const canvas = app.querySelector("canvas");
  const play = app.querySelector("#scare-play");
  const sound = app.querySelector("#scare-sound");
  const hint = app.querySelector("footer p");
  const status = app.querySelector("[role=status]");
  const flash = app.querySelector("#blood-flash");
  const progress = app.querySelector(".scare-progress");
  const time = app.querySelector("time");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 50);
  scene.add(camera);
  const model = { camera };
  setupJumpscare(model);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;

  let started = null;
  let frame;
  let withSound = false;
  let voice = null;

  function duration() {
    const audible = started === null ? withSound : !!voice;
    return audible ? JUMPSCARE_AUDIO_DURATION : JUMPSCARE_DURATION;
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setDrawingBufferSize(w, h, pixelRatio("auto", w, h, window.devicePixelRatio || 1));
    camera.aspect = w / h;
    camera.zoom = Math.min(1, camera.aspect * 1.15);
    camera.updateProjectionMatrix();
    if (!model.jumpVoid.visible) restJumpscare(model);
    renderer.render(scene, camera);
  }

  function silence() {
    if (!voice) return;
    // El grito y todos sus ecos se silencian juntos.
    voice.enabled = false;
    voice.master?.disconnect();
    voice.ctx?.close();
    voice = null;
  }

  function setSound(enabled) {
    withSound = enabled;
    if (enabled) AudioEngine.prepareJumpscare();
    else silence();
    time.textContent = duration().toLocaleString("es") + " s";
    sound.setAttribute("aria-pressed", String(enabled));
    sound.textContent = enabled ? "Desactivar sonido" : "Activar sonido";
    hint.textContent = enabled ? "El grito sonará al reproducir la animación." : "Sonido desactivado";
  }

  async function startSound() {
    const audio = voice = new AudioEngine();
    try {
      await audio.init();
      if (voice !== audio) return;
      if (audio.ctx.state === "suspended") await audio.ctx.resume();
      // Si el dispositivo tarda en reanudarse, seguir el fotograma actual.
      if (voice !== audio) return;
      const playing = await audio.jumpscare((performance.now() - started) / 1000);
      if (!playing && voice === audio) throw new Error("Grito no disponible");
    } catch {
      if (voice !== audio) return;
      setSound(false);
      hint.textContent = "No se pudo iniciar el audio.";
    }
  }

  function rest() {
    started = null;
    cancelAnimationFrame(frame);
    silence();
    play.textContent = "Reproducir animación";
    status.textContent = "Modelo estático";
    time.textContent = duration().toLocaleString("es") + " s";
    progress.style.transform = "scaleX(0)";
    flash.classList.remove("on");
    model.jumpGroup.visible = true;
    restJumpscare(model);
    renderer.render(scene, camera);
  }

  function animate(now) {
    const elapsed = Math.max(0, (now - started) / 1000);
    const total = duration();
    if (elapsed >= total) return rest();
    flash.classList.toggle("on", elapsed < 0.7);
    progress.style.transform = `scaleX(${elapsed / total})`;
    if (elapsed < JUMPSCARE_DURATION) {
      poseJumpscare(model, elapsed);
      renderer.render(scene, camera);
    } else if (model.specter.drift.value < JUMPSCARE_DURATION) {
      poseJumpscare(model, JUMPSCARE_DURATION);
      status.textContent = "Grito y reverberación";
      renderer.render(scene, camera);
    }
    if (elapsed >= SCREAM_DURATION && status.textContent !== "Reverberación") status.textContent = "Reverberación";
    frame = requestAnimationFrame(animate);
  }

  sound.onclick = () => setSound(!withSound);
  play.onclick = () => {
    if (started !== null) return rest();
    started = performance.now();
    if (withSound) startSound();
    play.textContent = "Detener";
    status.textContent = "Reproduciendo";
    animate(started);
  };
  window.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (started !== null) rest();
    else location.replace("./");
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      setSound(false);
      if (started !== null) rest();
    }
  });
  canvas.addEventListener("webglcontextrestored", resize);
  rest();
  new ResizeObserver(resize).observe(canvas);
}
