import { AudioEngine } from "./audio.js";
import * as THREE from "three";
import { heraldMarkup } from "./herald.js";
import { endingLetters } from "./endingText.js";
import { MenuScene } from "./menu/MenuScene.js";
import { softDisc, texCanvas } from "./render/texUtils.js";
import { grain } from "./render/weather.js";
import { pixelRatio } from "./render/quality.js";

export function showEnding({ night = 6, preview = false, audio, onExit }) {
  const overlay = document.createElement("section");
  overlay.className = "ending";
  overlay.setAttribute("aria-label", night === 5 ? "Carta de Luna" : "Final de Bella Luna Pizza");
  document.getElementById("app").append(overlay);

  if (preview) {
    playEpilogue(overlay, onExit, audio);
    return;
  }
  overlay.innerHTML = `
    <article class="letter ending-letter">
      <div class="document-scroll" tabindex="0">
        <div class="letter-stamp">Bella Luna</div>
        <h2 class="letter-dear" tabindex="-1">Carta de Luna</h2>
        <div class="letter-body">
          ${endingLetters[night].map(text => `<p>${text}</p>`).join("")}
        </div>
        <p class="letter-sign">— Señorita Luna<br /><span>Dueña · Bella Luna Pizza</span></p>
        ${night === 6 ? '<p class="letter-date ending-pay">Pago total de los seis turnos · $2,000 USD</p>' : ""}
      </div>
      <div class="document-actions">
        <button class="btn primary">${night === 5 ? "Volver al menú" : "Ver créditos"}</button>
      </div>
    </article>`;
  overlay.querySelector("h2").focus();
  overlay.querySelector("button").onclick = night === 5 ? () => {
    overlay.remove();
    onExit();
  } : () => showCredits(overlay, onExit, audio);
}

function showCredits(overlay, onExit, audio) {
  overlay.innerHTML = `
    <div class="ending-credits">
      <div>
        <h2 tabindex="-1">Bella Luna Pizza</h2>
        <p>Desarrollo · Bella Luna Pizza</p>
        <p>Gráficos 3D · Three.js</p>
        <p>Grabaciones de sonido · AderuMoro, OwlStorm y KaleidacousticsAudio</p>
        <p>Gracias por sobrevivir al turno.</p>
      </div>
      <button class="btn ghost">Continuar</button>
    </div>`;
  overlay.querySelector("h2").focus();
  overlay.querySelector("button").onclick = () => playEpilogue(overlay, onExit, audio);
}

function makePaper(photo) {
  const map = texCanvas((ctx,w,h) => {
    ctx.fillStyle = "#cfb27f";
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle = "#32261b";
    ctx.font = "bold 50px Georgia";
    ctx.textAlign = "center";
    ctx.fillText("EL HERALDO LOCAL", w/2, 61, w-28);
    ctx.fillRect(18,73,w-36,3);
    ctx.font = "bold 31px Georgia";
    ctx.fillText("Misterioso incidente en Bella Luna Pizza", w/2, 120, w-36);
    ctx.filter = "grayscale(1) sepia(.55) contrast(.8)";
    ctx.drawImage(photo, w*.26, 146, w*.49, 216);
    ctx.filter = "none";
    ctx.fillStyle = "#47382a";
    for (let i=0; i<30; i++) {
      const y = 150 + (i%15)*14;
      ctx.fillRect(i<15 ? 19 : w*.77,y, w*.19-(i%4)*9,3);
    }
    grain(ctx,w,h,52);
  }, 640,384);
  const geometry = new THREE.PlaneGeometry(.78,.47,12,8);
  geometry.rotateX(-Math.PI/2);
  const positions = geometry.attributes.position;
  for (let i=0; i<positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i);
    positions.setY(i, .017*Math.cos(x*17+z*8)+.012*Math.sin(z*31)+.045*(Math.abs(x)/.39)**6);
    positions.setX(i, x+.008*Math.sin(i*13.2));
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    map, roughness:1, side:THREE.DoubleSide,
  }));
}

function releaseExterior(exterior, renderer) {
  exterior.dispose();
  const resources = new Set([exterior.scene.background]);
  exterior.scene.traverse(object => {
    if (object.isInstancedMesh) object.dispose();
    if (object.geometry && !object.isSprite) resources.add(object.geometry);
    if (!object.material) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      resources.add(material);
      if (material.alphaMap) resources.add(material.alphaMap);
      if (material.map && material.map !== softDisc()) resources.add(material.map);
    }
  });
  for (const resource of resources) resource?.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
}

function playEpilogue(overlay, onExit, audio) {
  overlay.classList.add("ending-exterior");
  overlay.innerHTML = `
    <canvas aria-label="Estacionamiento de Bella Luna Pizza al amanecer"></canvas>
    <p class="ending-time">Domingo · 6:07 a. m.</p>
    <button class="btn ending-inspect" hidden>Examinar periódico <kbd>E</kbd></button>
    <dialog class="herald-reader" aria-label="El Heraldo Local">${heraldMarkup()}</dialog>
    <div class="ending-dark" aria-hidden="true"></div>
    <div class="ending-thanks" hidden>
      <h2>Gracias por jugar Bella Luna Pizza</h2>
      <button class="btn ghost">Volver al menú principal</button>
    </div>`;
  const canvas = overlay.querySelector("canvas");
  const reader = overlay.querySelector("dialog");
  const inspect = overlay.querySelector(".ending-inspect");
  const wind = new Audio(new URL("../assets/audio/wind.mp3", import.meta.url));
  const effects = audio ?? new AudioEngine();
  effects.init().catch(() => {});
  wind.loop = true;
  wind.volume = .19;
  const listeners = new AbortController();
  const { signal } = listeners;
  let frame, exterior, renderer;
  let stage = "arrival";
  let clock = 0, last = null, closingAt;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function leave() {
    listeners.abort();
    cancelAnimationFrame(frame);
    wind.pause();
    wind.removeAttribute("src");
    wind.load();
    if (!audio) effects.ctx?.close();
    if (exterior) releaseExterior(exterior, renderer);
    else renderer?.dispose();
    overlay.remove();
    onExit();
  }
  overlay.querySelector(".ending-thanks button").onclick = leave;
  function showThanks() {
    stage = "thanks";
    const thanks = overlay.querySelector(".ending-thanks");
    thanks.hidden = false;
    thanks.querySelector("button").focus();
  }
  function rustle() {
    effects.resume();
    effects.paperFlip();
  }
  function openPaper() {
    if (stage !== "ready") return;
    stage = "reading";
    inspect.hidden = true;
    rustle();
    reader.showModal();
    reader.querySelector(".herald-scroll").scrollTop = 0;
    reader.querySelector("h2").focus({preventScroll:true});
  }
  function closePaper() {
    stage = "closing";
    closingAt = clock;
    reader.close();
  }
  reader.querySelector(".herald-close").onclick = closePaper;
  reader.addEventListener("cancel", event => {
    event.preventDefault();
    closePaper();
  }, { signal });
  inspect.onclick = openPaper;
  function startWind() {
    effects.resume();
    if (stage !== "closing" && stage !== "thanks") wind.play().catch(() => {});
  }
  overlay.addEventListener("pointerdown", startWind, { signal });
  overlay.addEventListener("keydown", startWind, { signal });
  wind.play().catch(() => {});

  let paper;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias:false });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const resize = () => {
      renderer.setPixelRatio(pixelRatio("auto", innerWidth, innerHeight, devicePixelRatio || 1));
      renderer.setSize(innerWidth,innerHeight,false);
    };
    // Capturar la fachada con el mismo modelo, en un encuadre panorámico.
    exterior = new MenuScene(renderer,{dawn:true});
    exterior.setActive(true);
    renderer.setSize(720,420,false);
    exterior.camera.aspect = 720/420;
    exterior.camera.updateProjectionMatrix();
    exterior.camera.position.set(-5,2.6,15);
    exterior.camera.lookAt(0,2.75,0);
    exterior.update(0);
    exterior.draw(true);
    const photo = document.createElement("canvas");
    photo.width = 720;
    photo.height = 420;
    photo.getContext("2d").drawImage(canvas,0,0,720,420);
    reader.querySelector("img").src = photo.toDataURL("image/jpeg",.86);
    paper = makePaper(photo);
    exterior.scene.add(paper);
    exterior.resize();
    resize();
    window.addEventListener("resize",resize,{signal});
  } catch (error) {
    console.warn("No se pudo preparar el exterior del epílogo",error);
    canvas.hidden = true;
    reader.querySelector("figure").hidden = true;
    stage = "ready";
    inspect.hidden = false;
  }

  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  canvas.addEventListener("pointerup", event => {
    if (!paper || stage !== "ready") return;
    const box = canvas.getBoundingClientRect();
    pointer.set(2*(event.clientX-box.left)/box.width-1, 1-2*(event.clientY-box.top)/box.height);
    ray.setFromCamera(pointer,exterior.camera);
    if (ray.intersectObject(paper).length) openPaper();
  }, {signal});
  window.addEventListener("keydown", event => {
    if (event.code === "KeyE" && stage === "ready") openPaper();
  }, {signal});

  const ease = THREE.MathUtils.smoothstep;
  function draw(now) {
    const dt = last === null ? 0 : Math.min(.1,(now-last)/1000);
    clock += dt;
    last = now;
    if (exterior && paper) {
      const portrait = exterior.camera.aspect < 1;
      const sweep = reduced ? 1 : ease(clock,.9,4.8);
      const settle = ease(clock,3.4,4.8);
      const drift = reduced ? 0 : 1-settle;
      paper.visible = clock >= .9;
      // Cada rebote coincide con un mínimo de |sin(6t)|. Descartar los inaudibles.
      const bounce = Math.floor(clock * 6 / Math.PI);
      if (paper.visible && drift > 0 && bounce !== Math.floor((clock - dt) * 6 / Math.PI)
          && effects.ctx?.state === "running") {
        effects.paperFlip((.15 + .65 * sweep) * drift);
      }
      paper.position.set(-12+8.6*sweep,.055+drift*.55*Math.abs(Math.sin(clock*6)),
        5+(portrait ? 8.4 : 6.4)*sweep);
      paper.rotation.set(drift*Math.sin(clock*9)*.6,-.37+drift*clock*4,drift*.3);
      exterior.update(dt);
      const glance = reduced ? Number(clock >= 4.8) : ease(clock,1.5,4.8);
      const returnToFacade = stage === "closing" || stage === "thanks" ? ease(clock-closingAt,0,1) : 0;
      const look = glance*(1-returnToFacade);
      exterior.camera.lookAt(-1.5*look,2.45-1.48*look,1+5.4*look);
      if (stage === "closing") {
        const time = clock-closingAt;
        if (time >= 1.1) exterior.openSign.visible = false;
        if (time >= 3) {
          exterior.interiorLights.forEach(light => { light.intensity = 0; });
          exterior.windowGlows.forEach(glow => { glow.visible = false; });
          exterior.windowMaterials.forEach(material => material.color.setScalar(.13));
          exterior.roadMaterial.color.setRGB(.64,.71,.82);
        }
      }
      exterior.draw(true);
    }
    if (stage === "arrival" && clock >= 4.8) {
      stage = "ready";
      inspect.hidden = false;
    }
    if (stage === "closing") {
      const elapsed = clock-closingAt;
      const fade = ease(elapsed,3.4,6.6);
      overlay.querySelector(".ending-dark").style.opacity = fade;
      wind.volume = .19*(1-fade);
      if (elapsed >= 6.6) {
        wind.pause();
        showThanks();
        return;
      }
    }
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
}
