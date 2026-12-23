import * as THREE from "three";

const { smoothstep, lerp } = THREE.MathUtils;
const bell = (x, y) => Math.exp(-x*x - y*y);

// Igual que en el espectro, los rasgos se esculpen en una superficie continua.
// El pigmento y las sombras de las cavidades se calculan al crear al visitante.
export function sculptFace(face, pupils, lips, id, style) {
  const { skin, hair, eyes, jaw, opening, nose, mouth, smile, brow } = style;
  const old = id === "couple" || id === "companion";
  const bushy = old || id === "apron" || id === "courier";
  const capped = id === "courier" || id === "braids" || id === "tourist";
  const base = new THREE.Color(skin);
  const paint = new THREE.Color();
  const blush = new THREE.Color(0xa23c37);
  const lid = base.clone().multiplyScalar(.42);
  const orbit = new THREE.Color(0x241726);
  const fold = new THREE.Color(0x371d22);
  const lip = new THREE.Color(id === "pearls" ? 0x852539 : 0x854440);

  // Guardar el borde de cada fila para unir la nuca sin huecos al girar.
  const outline = [];
  face.surface(52, 48, (u, v) => {
    const a = (u-.5)*3.86;
    const y = v*480-230;
    const chin = 1-smoothstep(y,-220,-48);
    const w = lerp(jaw*.92, 197, smoothstep(y,-191,-34)) *
      Math.sqrt(Math.max(0, 1 - (Math.max(0,-y-118)/112)**2 - (Math.max(0,y-66)/184)**2));
    const x = w*Math.sin(a), ax = Math.abs(x);
    const sx = (ax-eyes)/54;
    const sy = (y-18+sx*4)/(opening+14);
    const socket = bell(sx,sy);
    const arch = bell(sx*.82,(y-65-(ax-eyes)*brow)/21);
    const cheek = bell((ax-106)/50,(y+37)/36);
    const hollow = bell((ax-136)/40,(y+96)/58);
    const wing = bell((ax-nose*.71)/(nose*.43),(y+51)/13);
    const nostril = bell((ax-nose*.53)/(nose*.27),(y+61)/7);
    const crease = bell((ax-nose+y*.57+29)/9,(y+92)/38);
    const bridge = bell(x/(nose*.61),(y-2)/(id === "suit" ? 85 : 67));
    const tip = bell(x/(nose*.64),(y+43)/24);
    const bag = bell(sx,(sy+1.11)*4.2);
    const beard = smoothstep(-y,82,201);
    const depth = (187-81*chin)*Math.sqrt(Math.max(0,1-(Math.max(0,-y-160)/70)**2
      - (Math.max(0,y-66)/184)**2));
    let z = 16+chin*61 + depth*Math.cos(a);
    z += -26*socket + 11*arch + 12*cheek - 11*hollow;
    z += 32*bridge + 37*tip + 18*wing - 8*nostril;
    z += 4*bag - (old ? 7 : 3)*crease + 5*bell(x/34,(y+89)/28);
    z += 7*bell(x/58,(y+191)/30) - 6*bell(x/48,(y+149)/13);
    paint.copy(base).lerp(blush,.23*cheek+.13*tip);
    paint.lerp(orbit, Math.min(.95, socket*1.33 + .35*bell(sx*.8,sy*.72)
      + (id === "nurse" || old ? .34 : .16)*bag));
    paint.lerp(fold, Math.min(1, .84*nostril + .5*bell(x/nose,(y+64)/10)));
    paint.multiplyScalar(1-.27*hollow-(old ? .42 : .17)*crease);
    if (id === "courier") paint.multiplyScalar(1-.46*beard);
    if (old) paint.multiplyScalar(1-.27*bell(x/113,(y-99+9*sx*sx)/6));
    const shade = id === "hood" ? .81 : capped ? .62 : .34;
    paint.multiplyScalar(1-shade*smoothstep(y+ax*.23, -12,130));
    const jawDrop = -23*smoothstep(-y,90,180)*(1-smoothstep(ax,75,169));
    if (u === 1) outline.push({ x, y, z });
    return [x,y,z,paint,0,jawDrop];
  });

  // Continuar desde la oreja derecha hasta la izquierda por detrás del cráneo.
  const hairColor = new THREE.Color(hair);
  const receding = id === "companion" || id === "apron";
  face.surface(24, 48, (u, v) => {
    const { x, y, z } = outline[Math.round(v*48)];
    const angle = Math.PI*u;
    const curve = Math.sin(angle);
    const depth = x * (.89 + .19*smoothstep(y,-135,54));
    const hairline = -38 - 91*curve + 5*Math.sin(angle*15);
    const coverage = smoothstep(y,hairline-8,hairline+8)
      * (receding ? 1-smoothstep(y,76,147) : 1);
    paint.copy(base).lerp(hairColor,coverage);
    paint.multiplyScalar(.82 + .07*coverage*Math.cos(31*angle + y*.009));
    return [x*Math.cos(angle), y, z-depth*curve, paint];
  });

  // Párpados almendrados, arco superciliar y reflejo húmedo sobre el iris.
  for (const s of [-1,1]) {
    const x = s*eyes;
    face.oval(skin, s*192,-18,0,31,56,29);
    face.oval(lid, s*204,-13,22,14,34,9);
    const white = id === "hood" ? 0xa89991 : 0xe0d7c5;
    face.surface(16,8,(u,v) => {
      const t = u*2-1, h = 1-t*t, k = v*2-1;
      const edge = Math.abs(k) === 1;
      const y = 18-3*t*s+(k*opening+3)*h;
      const z = 190-18*t*s + (23-12*k*k)*h;
      return [x+t*47,y,z, edge ? (k > 0 ? 0x24121b : lid) : white];
    });
    const down = id === "headphones" ? 5 : 0;
    pupils.oval(0xffffff,x-s*3,19-down,210,16,Math.min(18,opening*.78),9);
    face.oval(0xfffee7,x-s*3-5,25-down,219,3.5,3.5,3);
    // El borde superior recorre más distancia. Ambos párpados cubren
    // físicamente el iris y el reflejo, incluso cuando el ojo emite luz roja.
    for (const upper of [false,true]) {
      face.surface(16,5,(u,v) => {
        const t = u*2-1, h = 1-t*t;
        const k = upper ? v : 1-v;
        const seam = 18-3*t*s-4*h;
        const travel = upper ? opening+7 : -opening+7;
        const y = seam + k*(travel*h+(upper ? 3 : -3));
        const z = 192-18*t*s+38*h-4*k*h;
        return [x+48*t,y,z,k === 0 ? 0x23151b : lid, (1-k)*travel*h];
      });
    }
    const lift = id === "apron" && s === -1 ? 17 : 0;
    face.surface(12,2,(u,v) => {
      const t = u*2-1;
      const width = (bushy ? 15 : 9)*(1-.63*t*t-.28*s*t);
      return [x+57*t, 62+lift+9*(1-t*t)+57*s*t*brow+(2*v-1)*width,
        211-24*s*t-15*t*t+(v === .5 ? 5 : 0),hair];
    });
    if (id === "braids") {
      for (let i=0; i<6; i++) {
        const px = 48+14*i;
        face.oval(0x945138,s*px,-39+9*Math.sin(4*i+s),211-.00265*px*px,3.4,3.4,3);
      }
    }
  }
  // Labios con volumen, intercambiables por la sonrisa de la anomalía.
  lips.surface(20,10,(u,v) => {
    const t = u*2-1, h = 1-t*t;
    const height = (old ? 9 : 14)*h;
    const gap = v >= .4 && v <= .6;
    const drop = lerp(-33,5,smoothstep(v,.4,.6))*h;
    return [mouth*t, -122+smile*t*t+height*(2*v-1),
      209-.003*(mouth*t)**2+5*Math.sin(v*2*Math.PI)**2,
      gap ? 0x100911 : v > .5 ? fold : lip, 0, drop, -mouth*t*.28];
  });
}
