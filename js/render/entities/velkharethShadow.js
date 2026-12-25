import * as THREE from "three";
import { seeded } from "../texUtils.js";

// Tres campos periódicos de turbulencia en RGB y grano fino en A.
// Se generan una vez para que el coste de cada capa sea independiente
// del número de octavas y la pose estática sea reproducible.
let sharedGrain;
export function shadowGrain() {
  return sharedGrain ??= turbulence();
}

function turbulence() {
  const random = seeded(6378);
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  const field = new Float32Array(size * size);
  const { lerp, smoothstep } = THREE.MathUtils;
  for (let c = 0; c < 3; c++) {
    field.fill(.5);
    for (let n = 4, gain = .7; n <= 128; n *= 2, gain *= .57) {
      const grid = Float32Array.from({ length: n*n }, () => random() - .5);
      for (let y = 0; y < size; y++) {
        const v = y*n/size, row = Math.floor(v);
        const a = row*n, b = ((row+1)%n)*n;
        const fy = smoothstep(v-row, 0, 1);
        for (let x = 0; x < size; x++) {
          const u = x*n/size, i = Math.floor(u), j = (i+1)%n;
          const fx = smoothstep(u-i, 0, 1);
          field[y*size+x] += gain*lerp(lerp(grid[a+i],grid[a+j],fx), lerp(grid[b+i],grid[b+j],fx), fy);
        }
      }
    }
    for (let i = 0; i < field.length; i++) {
      pixels[i*4+c] = 255*THREE.MathUtils.clamp(field[i], 0, 1);
    }
  }
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = random()*256;
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Muestreo a distintas distancias sobre el mismo rayo de la cámara.
// Desplazar la masa a lo largo de Z produce paralaje entre los remolinos.
export const fogField = `
  uniform sampler2D grain;
  uniform float drift;
  vec3 eddy(vec2 p, float depth) {
    float t = drift*(1.38-.56*depth);
    vec2 q = p*depth*vec2(.38,.44) + vec2(.71,-.38)*depth;
    q -= vec2(.017,.076)*t;
    vec2 swirl = texture2D(grain, q*.57).rg-.5;
    q += vec2(swirl.y,-swirl.x)*.31;
    vec3 v = texture2D(grain,q+vec2(-.047,.024)*t).rgb-.5;
    vec3 fine = texture2D(grain, q*2.67+.32*v.gb+.031*t).rgb-.5;
    float silk = texture2D(grain, q*6.9+v.rg+.26*fine.gb).g-.5;
    return v + .47*fine + .28*silk;
  }
`;

const flow = `
  ${fogField}
  varying vec2 screen;
  uniform vec3 focus;
  uniform float aspect, engulf;
  uniform vec2 offset;
  vec2 ray() { return (screen+offset)*vec2(aspect,1.); }
  vec2 local(vec2 p) {
    vec2 h = (p-focus.xy)/focus.z;
    h.x *= 1. + .48*(1.-smoothstep(.45,1.35,aspect));
    return h;
  }
`;

// El cráneo, los pómulos y la mandíbula se insinúan a contraluz. Los
// extremos se disuelven en la misma turbulencia que atraviesa los cuernos.
function silhouette(uniforms) {
  // Altura, semiancho y profundidad desde el mentón hasta la coronilla.
  const rings = [
    [-.438,.002,.002],[-.392,.156,.12],[-.325,.292,.21],[-.235,.39,.279],
    [-.15,.412,.318],[-.032,.451,.34],[.093,.502,.364],[.187,.554,.398],
    [.29,.488,.356],[.374,.478,.354],[.458,.534,.408],[.572,.513,.391],
    [.726,.4,.347],[.839,.271,.266],[.895,.145,.155],[.94,.003,.003],
  ];
  const points = [], triangles = [];
  const sides = 96;
  const profile = new THREE.CatmullRomCurve3(rings.map(r => new THREE.Vector3(...r)));
  profile.getPoints(84).forEach(({ x:y, y:rx, z:rz },i) => {
    for (let j = 0; j < sides; j++) {
      const a = 2*Math.PI*j/sides;
      const ridge = 1+.016*Math.sin(7*a-5*y)+.009*Math.sin(12*a+4*y);
      const x = rx*Math.sin(a)*ridge;
      // La ceja sobresale hacia la cámara y la cuenca retrocede bajo ella.
      const dx = Math.abs(x)-.193, dy = y-.348-.32*dx;
      const r = Math.hypot(dx/.145,dy/.103);
      const socket = 1-THREE.MathUtils.smoothstep(r,.53,1.23);
      const brow = .114*Math.exp(-((dx/.209)**2+((dy-.105)/.048)**2));
      const bridge = .068*Math.exp(-((x/.047)**2+((y-.31)/.177)**2));
      // Crestas de hueso en V sobre los ojos y un filo bajo cada cuenca.
      const temple = Math.abs(x)-.39*(y-.405);
      const crest = .044*Math.exp(-((temple/.043)**2))+.036*Math.exp(-(((temple-.156)/.058)**2));
      const forehead = crest*THREE.MathUtils.smoothstep(y,.38,.57)*(1-THREE.MathUtils.smoothstep(y,.75,.91));
      const cheek = .079*Math.exp(-(((dy+.128)/.053)**2+((dx-.098)/.155)**2));
      const z = rz*Math.cos(a)*ridge-.267+.197*(1-THREE.MathUtils.smoothstep(y,-.4,.06));
      points.push(x,y,z+(brow+bridge+forehead+cheek-.168*socket)*Math.max(0,Math.cos(a)));
      if (!i) continue;
      const m = (i-1)*sides+j, n = (i-1)*sides+(j+1)%sides;
      triangles.push(m,n,m+sides, n,n+sides,m+sides);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const material = new THREE.ShaderMaterial({
    uniforms, toneMapped: false, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 N, localPos, viewPos;
      uniform float chinDrop;
      void main() {
        localPos = position;
        N = normalMatrix*normal;
        vec3 p = position;
        float jaw = 1.-smoothstep(-.295,.145,p.y);
        p.y -= jaw*chinDrop;
        p.z -= .23*jaw*chinDrop;
        p.x *= 1.-.28*jaw*chinDrop;
        viewPos = (modelViewMatrix*vec4(p,1.)).xyz;
        gl_Position = projectionMatrix*vec4(viewPos,1.);
      }`,
    fragmentShader: `
      ${fogField}
      varying vec3 N, localPos, viewPos;
      void main() {
        vec3 mist = eddy(viewPos.xy/(-viewPos.z),1.16);
        // Coordenadas de reposo: las placas no resbalan al bajar el mentón.
        vec2 uv = localPos.xy + vec2(.12,.26)*localPos.z;
        vec3 rock = texture2D(grain,uv*1.15).rgb;
        vec4 pores = texture2D(grain,uv*3.81+.054*rock.gb).rgba;
        vec3 chips = texture2D(grain,uv*1.81+.083*rock.rg+.026*pores.rb).rgb;
        // La piedra se fractura en placas. La cara de cada grieta que
        // mira a la luz atrapa una línea fina de gris carbón.
        float fissure = abs(chips.r-.46+.07*(pores.g-.5));
        float plate = smoothstep(.009,.056,fissure);
        float lip = exp(-64.*abs(fissure-.051))*smoothstep(.24,.63,pores.b);
        vec2 strata = vec2(abs(uv.x)-.39*uv.y,uv.y)+.042*chips.gb;
        vec3 veins = texture2D(grain,strata*vec2(5.4,1.52)).rgb;
        vec3 n = normalize(normalize(N)+.44*(pores.rgb-.5)+.29*(chips-.5)+.38*(veins-.5));
        float facing = clamp(dot(n,normalize(-viewPos)),0.,1.);
        float edge = pow(1.-facing,1.6);
        float reveal = smoothstep(-.31,.30,mist.r+.41*mist.b);
        float rim = .19*edge*(.49+.51*reveal);
        float key = max(0.,dot(n,vec3(-.41,.86,.31)));
        float relief = (.017+.176*key*key)*(.29+.64*rock.b+.52*veins.g+.32*(pores.a-.5));
        float glint = pow(max(0.,dot(n,vec3(.53,.49,.69))),16.)*.15;
        // Los ojos son la única fuente de luz roja sobre el cráneo.
        float dx = abs(localPos.x)-.193;
        float dy = localPos.y-.348-.32*dx;
        float orbit = length(vec2(dx/.145,dy/.103))+.099*(chips.g-.5);
        float hollow = 1.-smoothstep(.78,1.17,orbit);
        float mask = smoothstep(.13,.29,localPos.y)+.42*smoothstep(.24,.47,abs(localPos.x));
        float facets = .43+.57*smoothstep(.19,.52,veins.r+.27*pores.b-.14);
        float charcoal = rim*facets+(relief+glint+.115*lip)*(.08+.92*plate)*min(1.,mask+.26)*facets;
        // Oscurecer el pómulo siguiendo el borde inferior de la cuenca.
        float cheek = smoothstep(.01,.09,-dy)*(1.-smoothstep(1.12,1.79,orbit));
        charcoal *= 1.-.72*cheek;
        vec3 face = vec3(.93,.96,1.)*charcoal*(1.-hollow);
        gl_FragColor = vec4(face,max(hollow,smoothstep(.0,.16,facing)));
      }`,
  });
  const mesh = new THREE.Mesh(geometry,material);
  mesh.renderOrder = -.22;
  return mesh;
}

// Un solo flujo en el espacio de la cabeza. Abajo se abre hacia los
// costados y arriba se estrecha. Las dos caras comparten fase y remolinos.
const flameField = `
  ${fogField}
  varying vec2 plume;
  vec3 flame() {
    float y = plume.y;
    float flank = abs(plume.x)*(1.-smoothstep(.52,1.52,y));
    vec2 p = vec2(1.84*plume.x,1.32*y+1.14*flank-.62*drift);
    vec3 roll = eddy(p,1.07);
    vec2 fine = texture2D(grain,p*vec2(.94,.6)+.29*roll.rg).gb-.5;
    return roll+.61*vec3(fine,fine.x-fine.y);
  }
`;

// El humo fluye alrededor del relieve de la cara y se separa en jirones
// sobre la frente. El centro queda libre para leer las crestas del cráneo.
function crownTrail(uniforms) {
  const geometry = new THREE.PlaneGeometry(2.6,3.48,32,56);
  geometry.translate(0,1.06,0);
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      uniform float drift, chinDrop;
      varying vec2 plume;
      void main() {
        vec3 p = position;
        plume = p.xy;
        float lift = max(0.,p.y-.63);
        float side = smoothstep(.0,.62,abs(p.x));
        float lag = sin(4.*drift)-sin(4.*drift-1.53*lift);
        float wave = 5.*lift-3.*drift+2.4*p.x;
        float brow = 1.-smoothstep(.42,.77,p.y);
        p.y -= chinDrop*(1.-smoothstep(-.34,.11,p.y));
        p.z = .08+.105*brow-.29*side-.09*lift + .054*sin(wave)*min(1.,lift);
        p.x += .13*lag+.063*lift*sin(wave);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      ${flameField}
      void main() {
        vec3 curl = flame();
        float y = plume.y;
        float x = abs(plume.x);
        float side = smoothstep(.18,.49,x);
        float rise = smoothstep(.51,.81,y+.15*side+.13*curl.b);
        float tip = smoothstep(1.02,2.42,y);
        float width = .69-.18*smoothstep(.55,.95,y)-.44*tip;
        float fringe = x+(.065+.32*side+.22*rise)*(.66*curl.r-.54*curl.g);
        float body = 1.-smoothstep(width-.12,width+.17,fringe);
        float wisps = smoothstep(.17,.58,curl.b-.59*curl.r+.24*curl.g);
        body = max(body,rise*wisps*(1.-smoothstep(.23,.84,x)));
        float fade = (1.-smoothstep(2.05,2.69,y+.24*curl.r))*(1.-smoothstep(.96,1.28,x));
        fade *= smoothstep(-.67,-.35,y+.12*curl.g);
        // La masa densa nace en las sienes y envuelve el borde de la cabeza.
        float wisp = smoothstep(-.28,.39,curl.b+.57*curl.r-.31*curl.g);
        float wrap = smoothstep(.43,.84,length(vec2(x,.73*(y-.27)))+.13*curl.r);
        float density = (.065+.935*wrap)*(.39+.61*wisp)*body*fade;
        float ash = (.013+.075*(1.-body))*(1.-wisp);
        gl_FragColor = vec4(vec3(.89,.93,1.)*ash,density);
      }`,
  });
  const mesh = new THREE.Mesh(geometry,material);
  mesh.renderOrder = -.21;
  return mesh;
}

// La capa trasera rodea la nuca y se abre a ambos lados. Cerca de
// la mandíbula sigue al mentón, en los extremos la corriente se separa.
function sideSmoke(uniforms) {
  const geometry = new THREE.PlaneGeometry(2,2,72,32);
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      uniform float drift, chinDrop;
      varying vec2 plume;
      void main() {
        float x = position.x*1.83;
        float u = abs(x);
        float v = position.y;
        float wrap = smoothstep(.0,.61,u);
        float free = smoothstep(.27,1.74,u);
        float phase = 5.4*u-3.2*drift+1.6*sign(x)+v;
        float y = .23+v*(.82+.33*free);
        y -= chinDrop*(1.-smoothstep(-.35,.15,y))*(1.-free);
        y += free*(.38+.16*sin(phase));
        float z = -.72+.58*wrap+.07*wrap*sin(phase+v);
        plume = vec2(x,y);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(x,y,z,1.);
      }`,
    fragmentShader: `
      ${flameField}
      uniform float aspect;
      void main() {
        float u = abs(plume.x);
        float v = plume.y-.23;
        float travel = smoothstep(.25,mix(.9,1.47,smoothstep(.47,1.45,aspect)),u);
        vec3 curl = flame();
        float channel = v+.54*curl.r-.16*travel;
        float density = 1.02-.88*travel-1.13*abs(channel)+.87*curl.g+.52*curl.b;
        float soot = smoothstep(.0,.44,density);
        float edge = 1.-smoothstep(.49,.8,abs(v-.38*smoothstep(.27,1.74,u)));
        float fade = edge*(1.-smoothstep(1.12,1.8,u));
        float mist = smoothstep(-.37,.08,density);
        float ash = (.126+.092*curl.r+.051*curl.b)*(1.-soot)+.011*smoothstep(.12,.46,curl.r+curl.b);
        ash += (.065+.065*curl.g)*smoothstep(.36,.78,u)*smoothstep(.03,.53,v);
        gl_FragColor = vec4(vec3(.89,.93,1.)*ash,fade*mist);
      }`,
  });
  const mesh = new THREE.Mesh(geometry,material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -.24;
  return mesh;
}

const behind = `
  void main() {
    vec2 p = ray();
    vec2 h = local(p);
    float rim = .38+.62*smoothstep(-.73,.77,p.y);
    float ambient = .92;
    for (int i = 0; i < 3; i++) {
      float z = 1.43-.34*float(i);
      vec3 w = eddy(p-focus.xy/z,z);
      // La luz se extingue al penetrar en la masa. El ruido desplaza
      // el límite de cada capa en una dirección diferente.
      vec2 k = h + w.rg*vec2(.73,.49);
      float d = length(vec2(k.x,.65*(k.y-.21))) + .34*min(k.y,0.);
      float core = 1.-smoothstep(.10,.78,d-.31*w.b);
      float density = core + .064 + w.b*.69;
      float transmittance = exp(-1.72*max(0.,density));
      float scatter = (.17+.33*w.g)*smoothstep(.24,.75,d);
      ambient = ambient*transmittance + scatter*(1.-transmittance);
    }
    // Contraluz detrás de las astas. La masa de sombra se abre hacia
    // los hombros y deja libre el borde de la mandíbula.
    ambient *= smoothstep(.28,.89,length(h*vec2(1.,.69)));
    float halo = 1.-smoothstep(.54,1.57,length(vec2(h.x,.83*(h.y-.55))));
    ambient += (.22+.66*ambient)*halo*smoothstep(.21,.67,length(h));
    ambient *= rim*(1.-.82*smoothstep(.63,1.37,length(screen)));
    vec3 cold = vec3(.48,.51,.55);
    gl_FragColor = vec4(cold*ambient,1.);
  }
`;

// El demonio y sus dos apariciones comparten las mismas corrientes finas.
// Un filo gris en los bordes de cada banco separa las capas negras.
const smokeField = `
  struct Smoke { float billow; float curl; float ash; };
  Smoke smokeAt(vec2 p, vec3 v, vec3 w) {
    vec2 q = p*.63+vec2(.08,-.19)*drift+.32*vec2(w.g,-w.r);
    vec3 cloud = texture2D(grain,q+.12*v.rb).rgb-.5;
    vec3 filaments = texture2D(grain,3.6*q+.45*cloud.gb+.13*drift).rgb-.5;
    float billow = .72*v.g+.79*w.r-.4*w.b+.84*cloud.r+.5*filaments.b;
    float contour = 1.-smoothstep(.02,.43,abs(billow+.09));
    return Smoke(billow,cloud.g,contour*(.119-.154*cloud.b+.096*filaments.g));
  }
`;

// En la sala, la capa central absorbe la luz. Las otras dos se deshacen
// en jirones siguiendo el contorno de la figura o la dirección del cruce.
export const apparitionSmoke = `
  ${fogField}
  ${smokeField}
  // Dos lenguas de humo se curvan hacia dentro como las astas de Velkhareth.
  float smokeCrest(float x, float rise) {
    float u = clamp(rise,0.,1.);
    float bend = .29+.21*sin(2.7*u);
    return min(rise,.15-.12*u-abs(abs(x)-bend));
  }
  vec4 blackSmoke(vec2 p, vec3 v, float edge, float core, float wake) {
    vec3 w = eddy(p+.15*v.xy,.94);
    Smoke smoke = smokeAt(p,v,w);
    core *= 1.-step(.5,wake);
    float soot = smoothstep(-.21,.29,smoke.billow);
    float ragged = edge+.31*v.r+.22*w.b+.27*smoke.curl;
    float mantle = smoothstep(-.29,.17,ragged+.19*smoke.billow);
    float density = mantle*mix(.84+.16*soot,.14+.86*soot,wake);
    float ink = .004+(1.-.82*core)*(.012*(1.-soot)+1.18*smoke.ash);
    return vec4(vec3(.89,.93,1.)*ink,max(core,density));
  }
`;

const inFront = `
  ${smokeField}
  uniform vec3 roots[6];
  void main() {
    vec2 p = ray();
    vec3 v = eddy(p-focus.xy*1.62,.64);
    vec3 w = eddy(p+v.xy*.15,.94);
    float ragged = v.r+.54*w.b;
    Smoke smoke = smokeAt(p-.78*focus.xy,v,w);
    // Cada garra arrastra una estela densa alrededor de su raíz real.
    // Las estelas se superponen y absorben también el brillo de la madera.
    vec2 uv = vec2(p.x/aspect,p.y) + .115*v.rg + .06*w.gb;
    float darkness = 0.;
    for(int i=0; i<6; i++) {
      vec2 d = uv-roots[i].xy;
      d.x *= sign(roots[i].x);
      d.y -= min(0.,d.x)*.19;
      d.x = min(d.x,0.)*.76;
      darkness += (1.-smoothstep(.05,.4,length(d)))*roots[i].z;
    }
    float outer = length(screen*vec2(.86,.7))+.23*ragged;
    float tendrils = smoothstep(.54,1.12,outer+.65*w.g);
    // Una columna de humo envuelve la mandíbula y rebasa las sienes.
    // La distancia se mide desde la cabeza incluso al acercarse a la cámara.
    vec2 h = (p-focus.xy)/focus.z;
    float radius = length(vec2(1.16*h.x,h.y-.116));
    float mantle = smoothstep(.4,.76,radius+.14*smoke.curl+.16*ragged);
    // La mayor parte del humo queda por detrás de los cuernos.
    mantle *= 1.-.61*smoothstep(.18,.59,h.y)*(1.-smoothstep(.94,1.34,radius));
    float soot = smoothstep(-.13,.33,smoke.billow);
    float vapor = mantle*(.33+1.56*soot);
    float absorb = 1.-exp(-.54*darkness-.68*tendrils-vapor);
    float veil = smoothstep(.02,.44,engulf*1.98 - 1.31 + outer + .29*w.r);
    // A la última embestida, la oscuridad rodea la cámara y cierra el hueco.
    float extinction = max(veil,smoothstep(.82,1.,engulf));
    float glint = .008+.03*tendrils+.032*v.b+mantle*smoke.ash;
    vec3 wisps = vec3(.89,.93,1.)*max(.003,glint)*(1.-extinction)*exp(-.21*darkness);
    gl_FragColor = vec4(wisps, mix(absorb,1.,extinction));
  }
`;

// Corrientes que nacen en el vacío central y se enrollan hacia el borde.
// Cada una recorre una curva en Z. Comparten una malla y una sola pasada.
function currents(uniforms) {
  const random = seeded(482);
  const positions = [], flowData = [], triangles = [];
  const steps = 40;
  for (const side of [-1,1]) {
    for (let i = 0; i < 9; i++) {
      const base = positions.length/3;
      const level = (i-4)*.224+.14*(random()-.5);
      const phase = random()*6.28;
      const extent = .82+random()*.68;
      const radius = .12+.16*random();
      for (let j = 0; j <= steps; j++) {
        const u = j/steps;
        const z = .17*Math.sin(4*u+phase);
        for (const edge of [-1,1]) {
          positions.push(side*(.16+extent*u),level+edge*radius,z);
          flowData.push(u,edge,phase,side);
        }
        if (j === steps) continue;
        const a = base+2*j;
        if (side > 0) triangles.push(a,a+2,a+1,a+1,a+2,a+3);
        else triangles.push(a,a+1,a+2,a+1,a+3,a+2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("surface",new THREE.Float32BufferAttribute(flowData,4));
  geometry.setIndex(triangles);
  const material = new THREE.ShaderMaterial({
    uniforms, toneMapped: false, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec4 surface;
      uniform float drift, aspect, engulf;
      uniform vec3 focus;
      varying vec3 uvw;
      void main() {
        float u = surface.x;
        float phase = surface.z;
        float arc = u*7.5+phase+drift*(1.14+.34*surface.w);
        vec3 p = position;
        p.x *= min(1.36,aspect*.69);
        p.y += .115*sin(arc) + .052*cos(arc*1.73+.9*phase);
        p.z += .055*sin(arc*.72);
        // Evitar pliegues afilados al proyectar el extremo de la corriente.
        p.xy *= 1.-.68*p.z;
        p.z += .34*engulf;
        p.xy += focus.xy*(1.-u);
        p.xy *= .89+.18*focus.z;
        uvw = surface.xyz;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 uvw;
      uniform sampler2D grain;
      uniform float drift;
      void main() {
        vec2 p = uvw.xy*vec2(.62,.29)+uvw.z;
        p.x -= drift*.13;
        vec3 twist = texture2D(grain,p).rgb-.5;
        vec2 q = p+.29*twist.rg;
        float ridges = texture2D(grain,q*vec2(.92,4.)+.046*drift).b-.5;
        float silk = texture2D(grain,q*vec2(1.5,12.)+.17*ridges).r-.5;
        float value = twist.b+.74*ridges+.42*silk;
        float inside = 1.-smoothstep(.18,1.,abs(uvw.y));
        float ends = smoothstep(.0,.31,uvw.x)*(1.-smoothstep(.64,1.,uvw.x));
        float density = smoothstep(-.34,.21,value)*inside*ends;
        float rim = exp(-13.*abs(value-.021))*.049+.025*silk;
        gl_FragColor = vec4(vec3(.89,.93,1.)*max(.004,.013+rim),density*.58);
      }`,
  });
  const mesh = new THREE.Mesh(geometry,material);
  mesh.renderOrder = -.25;
  mesh.frustumCulled = false;
  return mesh;
}

export function buildShadow(uniforms) {
  uniforms.grain = { value: shadowGrain() };
  const plane = new THREE.PlaneGeometry(2,2);
  const [back,veil] = [behind, inFront].map((fragment, i) => {
    const material = new THREE.ShaderMaterial({
      uniforms, toneMapped: false, depthWrite: false, depthTest: false,
      transparent: i === 1,
      vertexShader: `
        varying vec2 screen;
        void main() {
          screen = position.xy;
          gl_Position = vec4(screen,0.,1.);
        }`,
      fragmentShader: flow + fragment,
    });
    const mesh = new THREE.Mesh(plane, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = i === 0 ? -.5 : 3;
    return mesh;
  });
  return { back, currents: currents(uniforms), smoke: sideSmoke(uniforms), silhouette: silhouette(uniforms),
    trail: crownTrail(uniforms), veil };
}
