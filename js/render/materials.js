import * as THREE from "three";
import { texCanvas, bumpFromColor } from "./texUtils.js";
import { roomSurfaces } from "./roomSurface.js";
import { grain } from "./weather.js";

export function buildMaterials(r) {
    const woodMap = texCanvas((ctx, w, h) => {
      const base = ctx.createLinearGradient(0, 0, w, 0);
      base.addColorStop(0, "#4a2818");
      base.addColorStop(0.35, "#6b3d24");
      base.addColorStop(0.55, "#5a3420");
      base.addColorStop(1, "#3e2214");
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) {
        const y = Math.random() * h;
        ctx.strokeStyle = `rgba(${20 + Math.random() * 30},${10 + Math.random() * 12},6,${0.12 + Math.random() * 0.3})`;
        ctx.lineWidth = 0.8 + Math.random() * 3.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.25, y + 10, w * 0.55, y - 8, w, y + 5);
        ctx.stroke();
      }
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`;
        ctx.beginPath();
        ctx.ellipse(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 1 + Math.random() * 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 256, 256);
    woodMap.repeat.set(2.2, 2.2);

    const plasterMap = texCanvas((ctx, w, h) => {
      ctx.fillStyle = "#5a4136";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 2200; i++) {
        const v = Math.random();
        ctx.fillStyle = v > 0.5
          ? `rgba(255,220,180,${Math.random() * 0.05})`
          : `rgba(0,0,0,${Math.random() * 0.1})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3);
      }
      for (let i = 0; i < 18; i++) {
        ctx.strokeStyle = "rgba(18,8,4,0.22)";
        ctx.lineWidth = 1 + Math.random();
        ctx.beginPath();
        const x0 = Math.random() * w;
        ctx.moveTo(x0, 0);
        ctx.lineTo(x0 + (Math.random() - 0.5) * 40, h);
        ctx.stroke();
      }
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = `rgba(10,5,2,${0.08 + Math.random() * 0.12})`;
        ctx.beginPath();
        ctx.ellipse(Math.random() * w, Math.random() * h, 20 + Math.random() * 50, 8 + Math.random() * 20, Math.random(), 0, Math.PI * 2);
        ctx.fill();
      }
    }, 256, 256);

    const tileMap = texCanvas((ctx, w, h) => {
      const n = 4;
      const s = w / n;
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const dark = (x + y) % 2 === 0;
          const g = ctx.createLinearGradient(x * s, y * s, (x + 1) * s, (y + 1) * s);
          if (dark) {
            g.addColorStop(0, "#24202a");
            g.addColorStop(1, "#191620");
          } else {
            g.addColorStop(0, "#614b40");
            g.addColorStop(1, "#523c34");
          }
          ctx.fillStyle = g;
          ctx.fillRect(x * s, y * s, s, s);
          for (let i = 0; i < 30; i++) {
            ctx.fillStyle = `rgba(${Math.random() > 0.5 ? 255 : 0},${Math.random() > 0.5 ? 200 : 0},100,${Math.random() * 0.05})`;
            ctx.fillRect(x * s + Math.random() * s, y * s + Math.random() * s, 2, 2);
          }
          ctx.strokeStyle = "rgba(8,4,2,0.55)";
          ctx.lineWidth = 3;
          ctx.strokeRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
        }
      }
    }, 256, 256);

    const metalMap = texCanvas((ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#5a646e");
      g.addColorStop(0.35, "#a8b2bc");
      g.addColorStop(0.55, "#78828c");
      g.addColorStop(1, "#3a444e");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 50; i++) {
        ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.07})`;
        ctx.fillRect(0, Math.random() * h, w, 1 + Math.random() * 2);
      }
      for (let i = 0; i < 80; i++) {
        ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 1, 6 + Math.random() * 10);
      }
      grain(ctx, w, h, 23);
      // Arañazos finos y cercos de tazas sobre el acero cepillado.
      for (let i = 0; i < 92; i++) {
        const x = Math.random()*w, y = Math.random()*h;
        ctx.strokeStyle = i%2 ? "#13192336" : "#fff7e42f";
        ctx.lineWidth = .62;
        ctx.beginPath();
        if (i < 7) ctx.arc(x,y,13+i,0,4+i*.34);
        else {
          ctx.moveTo(x,y);
          ctx.lineTo(x+Math.random()*43,y+Math.random()*38-19);
        }
        ctx.stroke();
      }
    }, 256, 256);

    const brickMap = texCanvas((ctx, w, h) => {
      ctx.fillStyle = "#2a1810";
      ctx.fillRect(0, 0, w, h);
      const bw = 64;
      const bh = 32;
      for (let row = 0; row < h / bh + 1; row++) {
        const off = (row % 2) * (bw / 2);
        for (let col = -1; col < w / bw + 1; col++) {
          const x = col * bw + off;
          const y = row * bh;
          const shade = 90 + Math.floor(Math.random() * 40);
          ctx.fillStyle = `rgb(${shade},${40 + Math.random() * 25},${20 + Math.random() * 15})`;
          ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
          ctx.fillStyle = `rgba(255,180,120,${Math.random() * 0.08})`;
          ctx.fillRect(x + 4, y + 4, bw * 0.4, 3);
        }
      }
      grain(ctx, w, h, 23);
    }, 256, 128);
    brickMap.repeat.set(3, 2);

    const clothMap = texCanvas((ctx, w, h) => {
      ctx.fillStyle = "#982b26";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,206,150,0.34)";
      for (let i = 0; i < 12; i++) {
        ctx.fillRect(i * w / 12, 0, w / 24, h);
        ctx.fillRect(0, i * h / 12, w, h / 24);
      }
    }, 256, 256);

    const woodBump = bumpFromColor(woodMap, 1.1);
    const brickBump = bumpFromColor(brickMap, 1.15);

    r.mats = {
      ...roomSurfaces(r, plasterMap, tileMap),
      wood: new THREE.MeshStandardMaterial({
        map: woodMap, bumpMap: woodBump, bumpScale: 0.04, roughness: 0.78, color: 0xffffff,
      }),
      woodDark: new THREE.MeshStandardMaterial({
        color: 0x806b68, roughness: 0.88, map: woodMap, bumpMap: woodBump, bumpScale: 0.03,
      }),
      metal: new THREE.MeshStandardMaterial({
        map: metalMap, roughness: 0.41, metalness: 0.47, color: 0xffffff,
      }),
      metalDark: new THREE.MeshStandardMaterial({ color: 0x3a4248, roughness: 0.38, metalness: 0.7 }),
      oven: new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: 0.85, map: brickMap, bumpMap: brickBump, bumpScale: 0.06,
      }),
      cloth: new THREE.MeshStandardMaterial({ map: clothMap, roughness: 0.92, color: 0xffffff }),
      ceramic: new THREE.MeshStandardMaterial({ color: 0xe8e0d4, roughness: 0.35, metalness: 0.05 }),
      wax: new THREE.MeshStandardMaterial({ color: 0xf0e0b8, roughness: 0.7 }),
    };
  }
