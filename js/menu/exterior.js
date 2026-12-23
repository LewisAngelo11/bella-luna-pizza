import { texCanvas } from "../render/texUtils.js";
import { grain, noise } from "../render/weather.js";

function disc(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function pine(ctx, x, y, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 1, y - height, 2, height);
  ctx.beginPath();
  const count = height > 96 ? 42 : 14;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const top = y - height * (1 - 0.86 * t);
    const side = i % 2 ? -1 : 1;
    const length = height * (0.014 + 0.165 * t) * (0.45 + Math.random() * 0.65);
    ctx.moveTo(x, top);
    for (let j = 0; j < 6; j++) {
      ctx.lineTo(x + length * side * j / 5, top + height * (0.02 * j + Math.random() * 0.025));
    }
    ctx.lineTo(x, top + height * 0.14);
    ctx.closePath();
  }
  ctx.fill();
}

export function skyTexture(dawn = false) {
  return texCanvas((ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, dawn ? "#263c57" : "#081120");
    sky.addColorStop(0.41, dawn ? "#6b859b" : "#42718a");
    sky.addColorStop(0.56, dawn ? "#ccad9a" : "#789096");
    sky.addColorStop(1, "#090d13");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 18);
    for (let i = 0; i < (dawn ? 0 : 370); i++) {
      disc(ctx, Math.random() * w, Math.random() * h * 0.42, Math.random() * 0.82, "#d5e9ff80");
    }
    for (let j = 0; j < 3; j++) {
      const color = ["#243e54", "#193143", "#102435"][j];
      for (let x = 0; x < w; x += 8) {
        const y = 225 + j * 40 + noise(x / 205, j) * 42;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 9, h - y);
        pine(ctx, x, y + 4, 15 + Math.random() * (20 + j * 34), color);
      }
    }
    for (let i = 0; i < 42; i++) {
      pine(ctx, Math.random() * w, 347, 90 + Math.random() * 155, "#0b1922");
    }
  }, 1024, 576);
}

export function moonTexture() {
  return texCanvas((ctx, w) => {
    const halo = ctx.createRadialGradient(128, 128, 28, 128, 128, 127);
    halo.addColorStop(0, "#daefffc9");
    halo.addColorStop(0.32, "#a1d7ff5e");
    halo.addColorStop(1, "#6699ff00");
    disc(ctx, 128, 128, 127, halo);
    disc(ctx, 128, 128, 37, "#f0faff");
    grain(ctx, w, w, 22);
  });
}

export function signTexture() {
  return texCanvas((ctx, w, h) => {
    ctx.fillStyle = "#170f16";
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 15);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#ff492d";
    ctx.shadowColor = "#ff2600";
    ctx.shadowBlur = 19;
    ctx.strokeRect(9, 9, w - 18, h - 18);
    ctx.shadowColor = "#ffad39";
    ctx.shadowBlur = 23;
    disc(ctx, 140, 138, 90, "#ffda72");
    ctx.shadowBlur = 0;
    disc(ctx, 174, 111, 82, "#1c1015");
    ctx.fillStyle = "#ffe598";
    ctx.font = "56px Georgia, serif";
    ctx.fillText("✦", 146, 154);
    ctx.font = "30px Georgia, serif";
    ctx.fillText("✦", 185, 97);
    ctx.font = "italic bold 123px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff0c7";
    ctx.shadowColor = "#ff9e36";
    ctx.shadowBlur = 20;
    ctx.fillText("Bella Luna", 550, 142, 607);
    ctx.font = "bold 65px sans-serif";
    ctx.shadowColor = "#ff0015";
    ctx.shadowBlur = 13;
    ctx.fillStyle = "#ff5c4d";
    ctx.fillText("P I Z Z A", 550, 222);
    for (const x of [265, 695]) {
      ctx.fillRect(x, 192, 122, 5);
      ctx.fillRect(x, 206, 122, 3);
    }
  }, 896, 280);
}

export function glassTexture(door = false) {
  return texCanvas((ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#481623");
    bg.addColorStop(0.44, "#e47d39");
    bg.addColorStop(0.7, "#92321c");
    bg.addColorStop(1, "#301521");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const dark = "#250f18";
    for (const x of (door ? [w * 0.5] : [w * 0.25, w * 0.74])) {
      const light = ctx.createRadialGradient(x, 96, 3, x, 96, 132);
      light.addColorStop(0, "#fff5b0");
      light.addColorStop(0.19, "#ffc65d");
      light.addColorStop(1, "#ffa05100");
      disc(ctx, x, 96, 132, light);
      ctx.fillStyle = dark;
      ctx.fillRect(x - 2, 0, 4, 77);
      ctx.beginPath();
      ctx.moveTo(x - 9, 70);
      ctx.lineTo(x - 33, 91);
      ctx.lineTo(x + 33, 91);
      ctx.lineTo(x + 9, 70);
      ctx.fill();
      disc(ctx, x, 96, 6, "#ffffce");
    }
    ctx.fillStyle = dark;
    ctx.fillRect(0, 215, w, h);
    for (let x = 0; x < w; x += 171) {
      ctx.fillRect(x, 190, 142, 8);
      ctx.fillRect(x + 58, 191, 14, 38);
      ctx.fillRect(x + 7, 168, 42, 49);
      ctx.fillRect(x + 88, 164, 10, 26);
      ctx.fillRect(x + 91, 156, 4, 12);
    }
    if (!door) {
      for (let y = 0; y < 67; y += 9) ctx.fillRect(0, y, w, 5);
      for (const x of [24, w - 24]) ctx.fillRect(x, 0, 2, 148);
    } else {
      ctx.fillRect(0, 238, w, 7);
      ctx.fillStyle = "#2e1520";
      ctx.fillRect(0, 246, w, h - 246);
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 2 ? "#ffeab022" : "#32152a28";
      ctx.fillRect(Math.random() * w, Math.random() * h, Math.random() * 2, 2 + Math.random() ** 6 * 81);
    }
    grain(ctx, w, h, 23);
  }, door ? 256 : 512, door ? 448 : 304);
}

// Reflejos fragmentados en el asfalto mojado, sin otra pasada de cámara.
export function asphaltTexture() {
  return texCanvas((ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    for (let y = 0, i = 0; y < h; y++) {
      const z = y / h;
      const ripple = noise(y / 6, 1) * 0.37;
      for (let j = 0; j < w; j++, i += 4) {
        const x = (j / w - 0.5) * 26;
        const n = noise(x * 0.82, y / 3) * 0.6 + noise(x * 2, y) * 0.4;
        const dx = x + (n + ripple) * (0.44 + 1.35 * z);
        const wet = (0.51 + n * 0.56 + Math.random() * 0.25) * (1 - z) ** 2;
        const reflection = wet * (1 / (1 + 2 * dx * dx) +
          1 / (1 + (Math.abs(dx) - 3.18) ** 2));
        const red = wet / (1 + (dx * 0.37) ** 2);
        const lamp = wet / (1 + 3*(dx - 8.46 + z*5)**2);
        const v = 20 + 12 * n + 16 * Math.random() - 10 * z;
        data[i] = v + lamp * 176 + reflection * 179 + red * 92;
        data[i + 1] = v + lamp * 121 + reflection * 88 + red * 6 + 5;
        data[i + 2] = v + lamp * 52 + reflection * 23 + 16;
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    ctx.scale(w / 768, h / 384);
    ctx.fillStyle = "#d5c5aa49";
    for (let i = -4; i <= 4; i++) ctx.fillRect(384 + (i + 0.5) * 78, 31, 2.3, 139);
    ctx.fillRect(0, 31, 768, 2);
    for (let i = 0; i < 480; i++) {
      ctx.strokeStyle = "#dcefff18";
      ctx.beginPath();
      ctx.ellipse(Math.random() * 768, Math.random() * 384, Math.random() * 6, 1.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, 512, 256);
}
