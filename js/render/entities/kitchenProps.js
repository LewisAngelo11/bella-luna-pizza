import { buildPizzaBoxes } from "./pizzaBoxes.js";
import * as THREE from "three";
import { seeded, texCanvas } from "../texUtils.js";
import { grain } from "../weather.js";

// Etiquetas impresas en el propio material, también en las copias instanciadas.
function packaging(tin) {
  return texCanvas((ctx,w,h) => {
    const g = ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0, "#683d21");
    g.addColorStop(.13, "#caa16b");
    g.addColorStop(.88, "#b0855c");
    g.addColorStop(1, "#553822");
    ctx.fillStyle = tin ? "#b23424" : g;
    ctx.fillRect(0,0,w,h);
    if (tin) {
      for (const y of [0,h-11]) {
        ctx.fillStyle = "#514133";
        ctx.fillRect(0,y,w,11);
        ctx.fillStyle = "#f8dab3";
        ctx.fillRect(0,y+3,w,5);
      }
      ctx.fillStyle = "#e9c384";
      ctx.fillRect(0,44,w,38);
      ctx.fillStyle = "#722019";
      ctx.font = "bold italic 24px Georgia";
      ctx.fillText("Luna",32,71);
      ctx.fillText("Luna",155,71);
    } else {
      ctx.fillStyle = "#62412e";
      ctx.fillRect(0,14,w,3);
      ctx.strokeStyle = "#402615";
      ctx.lineWidth = 3;
      ctx.strokeRect(17,70,85,39);
      ctx.fillStyle = "#402615";
      ctx.font = "bold 19px monospace";
      ctx.fillText("HARINA",27,96);
      ctx.fillStyle = "#eed4ae";
      ctx.fillRect(170,28,61,44);
      ctx.fillStyle = "#59402c";
      for (let i=0; i<13; i++) ctx.fillRect(175+4*i,33,1+i%3,29);
    }
    grain(ctx,w,h,41);
  },256,128);
}

export function buildKitchenProps(r) {
  const { metal, metalDark, wood } = r.mats;
  // Despensa. Las latas y las cajas se instancian junto con las del comedor.
  const carton = r.mat(0xffffff, { map: packaging(false) });
  const sauce = r.mat(0xffffff, { map: packaging(true), roughness: .46 });
  prepStation(r, carton);
  const can = new THREE.CylinderGeometry(0.108, 0.108, 0.27, 10);
  for (const x of [2, 4.34]) {
    for (const z of [-4.98, -5.59]) r.box(0.078, 2.46, 0.078, metalDark, x, 1.23, z);
  }
  for (let i = 0; i < 5; i++) {
    const y = i * 0.54 + 0.23;
    r.box(2.46, 0.07, 0.72, metal, 3.17, y, -5.28);
    if (i % 2 === 0) {
      for (let j = 0; j < 3; j++) {
        r.box(0.59, 0.36, 0.54, carton, j * 0.73 + 2.44, y + 0.215, -5.29);
        r.box(0.09, 0.362, 0.55, wood, j * 0.73 + 2.44, y + 0.215, -5.29);
      }
    } else {
      for (let j = 0; j < 8; j++) {
        const jar = new THREE.Mesh(can, sauce);
        jar.rotation.y = .3*Math.sin(i*9+j);
        jar.position.set(2.23 + 0.25 * j, y + 0.17, -5.18);
        r.root.add(jar);
      }
    }
  }
  r.box(0.52, 0.45, 0.55, carton, 2.7, 0.225, -4.29);
  r.box(0.5, 0.37, 0.4, wood, 3.23, 0.185, -4.14);
  r.box(1.62, 0.11, 0.25, metalDark, 0, 3.1, -4.63);
  r.box(1.47, 0.052, 0.19, r.mat(0xdcfffa, { emissive: 0xb4eaf0 }), 0, 3.02, -4.63);
}

// Una sola textura para las seis cubetas, sin dibujar cada ingrediente en 3D.
function toppings() {
  const random = seeded(43);
  return texCanvas(ctx => {
    ctx.fillStyle = "#222731";
    ctx.fillRect(0,0,768,128);
    const colors = ["#bd2414","#ffe39c","#589736","#ffbc23","#ae8467","#322833"];
    colors.forEach((color,i) => {
      ctx.save();
      ctx.translate(i*128,0);
      ctx.fillStyle = "#bcc3c1";
      ctx.fillRect(2,2,124,124);
      ctx.fillStyle = i===1 ? "#cc9945" : "#35201b";
      ctx.fillRect(7,7,114,114);
      ctx.beginPath();
      ctx.rect(8,8,112,112);
      ctx.clip();
      for (let n=0; n<160; n++) {
        ctx.save();
        ctx.translate(random()*128,random()*128);
        ctx.rotate(random()*Math.PI);
        ctx.fillStyle = color;
        ctx.strokeStyle = "#201008aa";
        ctx.lineWidth = 2;
        if (i===0 || i===5 || i===2) {
          ctx.beginPath();
          ctx.arc(0,0,i===0 ? 17 : 10,0,Math.PI*2);
          ctx.stroke();
          if (!i) ctx.fill();
          else {
            ctx.strokeStyle = color;
            ctx.lineWidth = 5;
            ctx.stroke();
          }
        } else {
          const h = i===1 ? 5 : 17;
          if (i!==1) ctx.strokeRect(-10,-h/2,20,h);
          ctx.fillRect(-10,-h/2,20,h);
        }
        ctx.fillStyle = 'rgba(255,242,199,' + random()*.45 + ')';
        ctx.fillRect(-6,-3,9,3);
        ctx.restore();
      }
      ctx.restore();
    });
  },768,128);
}

function prepStation(r, carton) {
  const table = new THREE.Group();
  table.position.set(-4.6,0,-2.45);
  table.rotation.y = -Math.PI / 2;
  r.root.add(table);
  const { metal, metalDark, wood } = r.mats;
  for (const x of [-1.26,1.26]) {
    for (const z of [-.44,.46]) r.box(.07,.94,.07,metalDark,x,.47,z,table);
  }
  r.box(2.7,.09,1.1,metal,0,.94,0,table);
  r.box(2.6,.055,.96,metal,0,.21,0,table);
  r.box(2.66,.35,.06,metalDark,0,1.16,.51,table);
  buildPizzaBoxes(r,table);
  r.box(2.3,.026,.09,r.mat(0xffe8b5,{emissive:0xffdf99}),0,1.94,.06,table);
  for (const x of [-.8,0,.8]) {
    const box = r.box(.65,.44,.62,carton,x,.458,0,table);
    box.rotation.y = Math.PI;
  }
  const tray = r.box(2.49,.095,.425,metal,0,1.12,.229,table);
  tray.rotation.x = -.49;
  const map = toppings();
  const bins = new THREE.Mesh(new THREE.PlaneGeometry(.99,.97),
    new THREE.MeshStandardMaterial({map, emissiveMap:map, emissive:0x797169}));
  tray.add(bins);
  bins.rotation.x = -Math.PI/2;
  bins.position.y = .51;
  r.box(1.72,.045,.54,wood,0,1.008,-.264,table);
  const dough = new THREE.Mesh(new THREE.SphereGeometry(1,20,10),r.mat(0xffdc91));
  dough.position.set(-.31,1.032,-.26);
  dough.scale.set(.245,.055,.236);
  table.add(dough);
  for (const [radius,length,material] of [[.06,.56,wood],[.026,.84,r.mats.woodDark]]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,12),material);
    pin.rotation.z = Math.PI/2;
    pin.position.set(.38,1.093,-.27);
    table.add(pin);
  }
}
