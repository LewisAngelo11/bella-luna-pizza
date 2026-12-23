import * as THREE from "three";
import { glow, seeded, texCanvas } from "../texUtils.js";

export function buildDoor(r) {
  const frame = r.doorGroup = new THREE.Group();
  frame.position.set(0, 0, -7.05);
  r.root.add(frame);
  const outside = r.backForest = new THREE.Mesh(new THREE.PlaneGeometry(2.8,3.8),
    new THREE.MeshBasicMaterial({ map: forestView(), toneMapped:false }));
  outside.rotation.y = Math.PI;
  outside.position.set(0,1.3,1.6);
  outside.visible = false;
  frame.add(outside);
  const { wood, metal, metalDark } = r.mats;
  r.box(2.0, 0.22, 0.22, wood, 0, 2.54, -0.08, frame);
  for (const x of [-0.82, 0.82]) r.box(0.36, 2.55, 0.22, wood, x, 1.25, -0.08, frame);
  r.box(1.7, 0.14, 0.2, metalDark, 0, 0.07, -0.08, frame);
  r.box(1.94, 0.32, 0.085, r.mat(0x7a120e, { emissive: 0x8b1307 }), 0, 2.86, -0.13, frame);
  r.makeLabel("PUERTA TRASERA", 0, 2.86, -0.18, 0.25, 0xffecd6, frame).rotation.y = Math.PI;
  glow(frame, 0xff391d, 0.36, 0, 2.86, -0.2, 3.6, 1.15);
  // El área del vano sigue siendo interactiva con la puerta abierta.
  const hit = r.box(1.44, 2.46, 0.08, metalDark, 0, 1.24, 0.21, frame);
  hit.visible = false;
  r.markInteractable(hit, "door");

  const pivot = r.doorPivot = new THREE.Group();
  pivot.position.set(-0.65, 1.25, -0.04);
  frame.add(pivot);
  r.door = r.box(1.3, 2.35, 0.12, r.mat(0x735143), 0.65, 0, 0, pivot);
  for (const y of [-0.58, 0.58]) r.box(1.07, 0.89, 0.03, wood, 0.65, y, -0.08, pivot);
  r.box(1.22, 0.11, 0.08, metalDark, 0.65, 0, -0.13, pivot);
  r.doorKnob = r.box(0.11, 0.11, 0.14, new THREE.MeshStandardMaterial({
    color: 0x33ff77, emissive: 0x22aa44, emissiveIntensity: 0.9,
  }), 1.14, 0, -0.14, pivot);
  r.doorBolt = r.box(0.29, 0.1, 0.08, metal, 1.17, 0.28, -0.14, pivot);
  r.markInteractable(r.door, "door");
  r.markInteractable(r.doorKnob, "door");
}

// Telón detrás del umbral. El marco recorta la vista al girar la puerta.
function forestView() {
  const random = seeded(196);
  return texCanvas((ctx,w,h) => {
    const sky = ctx.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,"#07152b");
    sky.addColorStop(.42,"#6298bb");
    sky.addColorStop(.57,"#9dbcc9");
    sky.addColorStop(.6,"#304961");
    sky.addColorStop(1,"#070b10");
    ctx.fillStyle = sky;
    ctx.fillRect(0,0,w,h);
    for (let layer=0; layer<3; layer++) {
      ctx.fillStyle = ["#50748b","#24455d","#0b1b29"][layer];
      for (let x=0; x<w; x+=12+layer*11+random()*20) {
        if (layer===2 && Math.abs(x-256)<52) continue;
        const base = 405+layer*30+random()*12;
        const height = 90+random()*116+layer*Math.abs(x-256)*.9;
        ctx.fillRect(x-3,base-height,6,height);
        for (let j=0; j<16; j++) {
          const y = base-height+j*height*.052;
          const width = height*(.035+j*.009);
          ctx.beginPath();
          ctx.moveTo(x,y);
          for (const sign of [-1,1]) {
            ctx.moveTo(x,y);
            ctx.lineTo(x+sign*width*(.65+random()*.45),y+height*.12);
            ctx.lineTo(x,y+height*.08);
          }
          ctx.fill();
        }
      }
    }
    // Reflejos de la lluvia en el camino.
    for (let i=0; i<850; i++) {
      const y = 462+random()*260;
      ctx.fillStyle = 'rgba(158,209,231,'+random()*.22+')';
      ctx.fillRect(246+(random()-.5)*(y-420)*1.4,y,random()*34,1.5);
    }
  },512,704);
}
