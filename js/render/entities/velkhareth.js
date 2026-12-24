import * as THREE from "three";
import { VELKHARETH_IMPACT, VELKHARETH_ROAR } from "../../jumpscareTiming.js";
import { seeded } from "../texUtils.js";
import { buildShadow, fogField } from "./velkharethShadow.js";

const { smoothstep } = THREE.MathUtils;

// Secciones perpendiculares a una espina curva. Cada sección conserva
// el ángulo y la distancia a la raíz para que las vetas sigan la torsión.
function relief(build, profile, steps = profile ? 32 : 15, sides = profile ? 24 : 16) {
  const claw = !!profile;
  const points = [], indices = [], surface = [], pivots = [];
  build((path, radius, seed, broken = false) => {
    const base = points.length/3;
    const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)));
    const frames = curve.computeFrenetFrames(steps, false);
    const phase = seed*63;
    for (let i = 0; i <= steps; i++) {
      const t = i/steps;
      const center = curve.getPointAt(t);
      // Se ensancha bajo la encía y se quiebra en facetas hacia la punta.
      const crown = .73 + .29*smoothstep(t,0,.29) - .17*smoothstep(t,.3,.64);
      const taper = broken ? 1-.48*t-.52*smoothstep(t,.86,1) : (1-t**2.3)**1.24;
      const r = radius*(claw ? profile(t) : crown*taper);
      for (let j = 0; j < sides; j++) {
        const a = 2*Math.PI*j/sides;
        const twist = a + t*(.52+.21*Math.sin(phase));
        const flute = claw
          ? .083*Math.sin(7*a+phase+.9*t)+.06*Math.sin(3*a+.4*t)
          : .115*Math.sin(3*a+phase+t)+.066*Math.sin(5*a-phase+4*t);
        const notch = Math.max(0,Math.cos(a+phase))**6 * smoothstep(t,.42,.76);
        const size = r*(1+flute-(claw ? .06 : .48)*notch);
        const v = center.clone()
          .addScaledVector(frames.normals[i], size*Math.cos(twist))
          .addScaledVector(frames.binormals[i], size*Math.sin(twist)*(claw ? .68 : .82));
        if (broken) v.addScaledVector(frames.tangents[i], -.013*notch*t*t);
        points.push(v.x,v.y,v.z);
        surface.push(Math.cos(a),Math.sin(a),t,seed);
        if (!claw) {
          const u = path[0][0]/.26;
          pivots.push(...path[0],.145*u*u+.013*u);
        }
        if (i === steps) continue;
        const k = base+i*sides, m = k+j, n = k+(j+1)%sides;
        indices.push(m,n,m+sides, n,n+sides,m+sides);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points,3));
  geo.setAttribute("surface", new THREE.Float32BufferAttribute(surface,4));
  if (!claw) geo.setAttribute("pivot", new THREE.Float32BufferAttribute(pivots,4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function enamel(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms, toneMapped: false, transparent: true, depthWrite: true,
    vertexShader: `
      attribute vec4 surface;
      attribute vec4 pivot;
      uniform float gape, drift, smile, halfGap;
      varying vec4 detail;
      varying float recess;
      varying vec3 N;
      void main() {
        detail = surface;
        recess = smoothstep(.15,.20,-pivot.z);
        // Al abrirse el vacío, las piezas se despliegan de atrás hacia
        // delante. La raíz permanece anclada mientras la punta gira.
        float fan = smoothstep(.02,.84,gape+.21*abs(pivot.x)-.19*surface.w);
        float twitch = .043*sin(22.*drift + surface.w*45.) * gape;
        float angle = (1.-fan)*1.02 + twitch + recess*(.28-.36*gape);
        mat2 tilt = mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
        vec3 p = position-pivot.xyz;
        float elongation = 1.+.43*(1.-smile)*smoothstep(.75,1.,gape);
        p.y *= elongation;
        p.yz = tilt*p.yz;
        if (abs(pivot.x) > .26) {
          // Las púas laterales se separan con las dos mitades de la boca.
          p *= (1.-smile)*smoothstep(.12,.34,halfGap);
          p.y += pivot.y*(halfGap/.36-1.);
        } else {
          // La cuarta componente guarda cuánto sube la raíz al sonreír.
          p.y += smile*pivot.w;
        }
        p.x += pivot.x*(fan-1.)*.28*surface.z;
        p.z += recess*.074*fan*surface.z;
        vec3 n = normal;
        n.y /= elongation;
        n.yz = tilt*n.yz;
        N = normalMatrix*n;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p+pivot.xyz,1.);
      }`,
    fragmentShader: `
      varying vec4 detail;
      varying float recess;
      varying vec3 N;
      uniform sampler2D grain;
      uniform float gape;
      void main() {
        float t = detail.z;
        vec2 uv = detail.xy*.64+detail.w*3.;
        vec4 pits = texture2D(grain,uv+vec2(t*.25,t*1.5));
        vec4 stain = texture2D(grain,uv*.42+.027*pits.rg+vec2(0.,t*.6));
        vec4 cuts = texture2D(grain,uv*1.8+.018*stain.gb+t*.06);
        float crack = 1.-smoothstep(.0,.045,abs(cuts.r-.48));
        vec3 n = normalize(N+.23*(pits.rgb-.5)+.15*(cuts.rgb-.5));
        float moon = max(0.,dot(n,vec3(-.42,.44,.79)));
        float rim = pow(1.-clamp(n.z,0.,1.),2.);
        float gleam = pow(max(0.,dot(n,vec3(.32,.36,.87))),21.);
        float decay = smoothstep(.23,.71,stain.r*.65+pits.g*.35);
        float value = .115 + .43*moon*moon + .19*rim + .38*gleam;
        value *= (.47+.55*decay+.33*(pits.a-.5))*(1.-.39*crack);
        value *= .78+.34*detail.w;
        float root = smoothstep(.045,.47,t+.21*(pits.b-.5));
        vec3 bone = mix(vec3(.32,.32,.33),vec3(.91,.91,.9),decay);
        bone *= mix(vec3(1.),vec3(.56,.41,.38),recess);
        vec3 glint = vec3(.11,.026,.017)*(.23+rim)*(.21+stain.g)*(1.-t);
        gl_FragColor = vec4(bone*value*root+glint, smoothstep(.04,.49,gape-.16*detail.w)*root);
      }`,
  });
}

// Posición, anchura, longitud y desviación lateral en cada arcada.
// Los huecos y las fracturas de una hilera no se repiten en la opuesta.
const upper = [
  [-.253,.020,.118, .017], [-.218,.025,.152,.018], [-.168,.038,.268,.046],
  [-.115,.019,.078,-.004], [-.066,.034,.146,.010], [.005,.030,.135,-.012],
  [.056,.018,.083,-.017], [.109,.032,.167,.012], [.167,.036,.255,-.044],
  [.212,.026,.151,-.020], [.254,.019,.103,-.019],
];
const lower = [
  [-.245,.022,.088,.008], [-.203,.029,.185,.025], [-.162,.018,.071,.012],
  [-.104,.031,.142,-.011], [-.053,.022,.097,-.018], [-.007,.025,.125,-.008],
  [.049,.032,.154,-.009], [.114,.023,.089,.013], [.167,.031,.192,-.020],
  [.219,.018,.107,-.012], [.251,.017,.088,-.026],
];

function jaw(material, sign, random) {
  const shape = relief(add => {
    for (const [x,width,length,lean] of sign > 0 ? upper : lower) {
      // Las dos hileras suben hacia las comisuras. Un lado se eleva un
      // poco más y las puntas se acortan al cerrarse el espacio entre ellas.
      const u = x/.26, arch = u*u;
      const y = -sign*(.095*arch+.016*random());
      const z = -.098*arch+.027*random();
      const size = length*(.87-.36*arch);
      const bend = .016*(random()-.5)+(length>.18 ? Math.sign(x)*.013 : 0);
      add([
        [x,y,z], [x+bend,y-sign*size*.34,z+.033],
        [x+lean*.54+bend,y-sign*size*.73,z+.048],
        [x+lean*.81,y-sign*size,z+.025+.014*random()],
      ],width,random(),length<.103);
    }
    // Una segunda hilera emerge en los huecos de la primera, en penumbra.
    const inner = seeded(sign > 0 ? 178 : 634);
    for (let i = 0; i < 13; i++) {
      const x = (i-6)*.038+.016*(inner()-.5);
      const u = x/.26;
      const y = -sign*(.046+.084*u*u);
      const tip = y-sign*(.097+.086*inner())*(1-.45*u*u);
      add([[x,y,-.25],[x*.97,(y+tip)*.5,-.218],[x*.83,tip,-.23]],
        .012+.008*inner(),inner());
    }
    // Dientes que apuntan hacia la garganta desde las comisuras.
    for (const side of [-1,1]) {
      for (let j = 0; j < 4; j++) {
        const x = side*(.264+.012*j+.016*inner());
        const y = -sign*(.136+.058*j);
        const size = .049+.052*inner();
        add([[x,y,-.126],[x*.95,y-sign*.014,-.087],
          [x-side*size*.6,y-sign*.027,-.082],[x-side*size,y-sign*(.052-.008*j),-.115]],
          .019+.008*inner(),inner());
      }
    }
  });
  return new THREE.Mesh(shape, material);
}

// Las paredes se hunden detrás de las dos arcadas. El centro queda negro
// incluso cuando la cámara se acerca a las púas del fondo.
function throat(uniforms) {
  const geometry = new THREE.RingGeometry(.035,1,72,12);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const radius = Math.min(1,Math.hypot(x,y));
    const a = Math.atan2(y,x);
    const fold = .027*Math.cos(19*a+4*radius)+.018*Math.sin(31*a);
    pos.setXYZ(i,x*(1+fold),y*(1+fold),-.11-.62*(1-radius)**1.45+fold);
  }
  geometry.computeVertexNormals();
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      uniform float drift, smile;
      varying vec3 N, wall;
      void main() {
        wall = position;
        N = normalMatrix*normal;
        vec3 p = position;
        p.xy *= 1.+.031*sin(19.*p.z+drift*13.);
        p.y *= 1.-.37*p.x*p.x*smile;
        p.y += (1.08*p.x*p.x+.084*p.x)*smile;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 N, wall;
      uniform sampler2D grain;
      void main() {
        float r = length(wall.xy);
        vec3 pits = texture2D(grain,wall.xy*.9+wall.z).rgb;
        float fold = abs(normalize(N+.31*(pits-.5)).x);
        float edge = smoothstep(.32,.83,r+.12*(pits.b-.5))*(1.-smoothstep(.86,1.04,r));
        float rib = .5+.5*sin(51.*r+12.*pits.b+wall.y*7.);
        vec3 tissue = texture2D(grain,wall.xy*3.2+.19*pits.rg).rgb;
        float stain = edge*(.05+.22*fold)*(.24+pits.r)*(.36+.37*rib+.59*tissue.g);
        vec3 flesh = vec3(.54,.118,.096)*stain + vec3(.29,.14,.12)*pow(fold,13.)*edge;
        gl_FragColor = vec4(flesh,1.-smoothstep(.87,1.,r));
      }`,
  });
  const tunnel = new THREE.Mesh(geometry,material);
  tunnel.renderOrder = -.1;
  return tunnel;
}

function heartwood(uniforms, horn = false) {
  return new THREE.ShaderMaterial({
    uniforms, toneMapped: false, transparent: true, depthWrite: !horn,
    vertexShader: `
      attribute vec4 surface;
      uniform float reach;
      varying vec4 detail;
      varying vec3 N, viewPos;
      void main() {
        detail = surface;
        N = normalMatrix*normal;
        vec3 p = position;
        // Sólo la punta libre se curva hacia la cámara al cerrar la garra.
        if (!${horn} && surface.w > 0.) {
          float bend = smoothstep(.42,1.,surface.z)*reach;
          p.z += .102*bend;
          p.y -= .058*bend*bend;
        }
        viewPos = (modelViewMatrix*vec4(p,1.)).xyz;
        gl_Position = projectionMatrix*vec4(viewPos,1.);
      }`,
    fragmentShader: `
      ${fogField}
      varying vec4 detail;
      varying vec3 N, viewPos;
      uniform float reach;
      void main() {
        float t = detail.z;
        vec2 p = detail.xy+detail.w*5.;
        vec3 knot = texture2D(grain,p*.31+vec2(.019,t*.54)).rgb;
        vec2 groove = p+.084*knot.gb + .014*sin(23.*t+7.*knot.r);
        vec4 bark = texture2D(grain,groove*1.45+vec2(t*.18,.03));
        vec4 thread = texture2D(grain,groove*4.2+.042*bark.gb+vec2(.04,t*.21));
        float split = 1.-smoothstep(.0,.078,abs(bark.g-.47));
        float grainLine = smoothstep(.42,.73,thread.r+.19*(bark.g-.5));
        vec3 n = normalize(normalize(N)+.36*(bark.rgb-.5)+.19*(thread.rgb-.5));
        float key = max(0.,dot(n,vec3(-.26,.78,.56)));
        float luster = pow(max(0.,dot(n,vec3(.08,.42,.90))),15.);
        float edge = pow(1.-clamp(n.z,0.,1.),3.);
        float value = .034+.138*key+.157*luster+.18*edge;
        value *= (.27+.74*bark.r+.71*grainLine+.39*(thread.a-.5))*(1.-.69*split);
        if (${horn}) {
          vec3 mist = eddy(viewPos.xy/(-viewPos.z),1.16);
          // Los cuernos tienen anillos. Las púas cortas conservan las vetas longitudinales.
          bool spike = detail.w < 0.;
          float ridge = spike ? grainLine : .5+.5*cos(113.*t+4.*knot.r+2.*bark.b+detail.w*13.);
          float rim = pow(1.-clamp(dot(n,normalize(-viewPos)),0.,1.),1.45);
          float shell = .009+value*(.14+.52*ridge)+.32*rim*(.46+.77*bark.g);
          float graphite = shell*(.59+.41*key)+.088*pow(ridge,4.)*key;
          if (spike) {
            graphite += (.205*rim+.062*key)*(.5+.85*knot.g);
            graphite *= (.62+.51*bark.r+.24*grainLine)*(1.-.28*split);
          }
          float opacity = spike ? smoothstep(.03,.38,t) : .99-.1*max(0.,mist.r);
          gl_FragColor = vec4(vec3(.93,.96,1.)*graphite,opacity);
          return;
        }
        // Las garras emergen de la palma negra.
        float nail = step(0.,detail.w)*smoothstep(.43,.69,t+.12*(knot.r-.5));
        float root = detail.w < 0. ? smoothstep(.09,.62,t) : smoothstep(.0,.18,t);
        vec3 shade = vec3(.93,.96,1.)*mix(.25,.48+.28*knot.g,nail)*value;
        shade += (1.-nail)*.058*edge*(.52+bark.r);
        // El humo negro pasa por delante de las uñas. A ratos sólo
        // quedan visibles las articulaciones que se acercan a cámara.
        vec3 mist = eddy(viewPos.xy/(-viewPos.z),.86);
        float cover = smoothstep(-.28,.24,mist.g+.42*mist.r+.16*nail);
        float tip = nail*smoothstep(.72,1.,t+.14*mist.b);
        float visible = (1.-.72*cover)*(1.-.28*nail);
        float opacity = root*smoothstep(0.,.22,reach)*(.98-.48*cover);
        gl_FragColor = vec4(shade*root*visible,opacity*(1.-.68*tip));
      }`,
  });
}

// Los cuernos grandes vuelven hacia el cráneo. La pareja corta se
// separa de la sien para que se recorte también durante la embestida.
function horns(uniforms) {
  const geometry = relief(add => {
    for (const s of [-1,1]) {
      add([
        [s*.245,.525,-.12], [s*.51,.57,-.12], [s*.78,.641,-.14],
        [s*.976,.761,-.17], [s*1.041,.928,-.24], [s*.995,1.095,-.33],
        [s*.856,1.212+s*.018,-.434],
      ],.215,s < 0 ? .37 : .82);
      add([
        [s*.32,.296,-.095],[s*.495,.245,-.13],[s*.68,.242,-.19],
        [s*.828,.299,-.22],[s*.946,.434,-.285],
      ],.108,s < 0 ? .64 : .27);
    }
  },t => (1-t)**.79*(1+.042*Math.sin(81*t)));
  const mesh = new THREE.Mesh(geometry,heartwood(uniforms,true));
  // Las raíces quedan detrás de las sienes, incluso en formato vertical.
  mesh.renderOrder = -.23;
  return mesh;
}

// Las púas siguen la frente y los pómulos, sin el ajuste de escala que
// mantiene los cuernos en pantalla al girar el teléfono.
function skullSpines(material) {
  const random = seeded(427);
  const geometry = relief(add => {
    for (const side of [-1,1]) {
      const spike = (radius, ...path) => add(path.map(([x,y,z]) => [side*x,y,z]),radius,-random());
      spike(.085, [.038,.525,.112], [.083,.701,.105], [.119,.847,.033], [.074,.98+.032*side,.009]);
      spike(.109, [.144,.482,.118], [.222,.668,.094], [.338,.844,.033], [.372,1.019-.035*side,.006]);
      spike(.086, [.292,.487,.062], [.405,.619,.045], [.52,.717,.018], [.586,.858+.023*side,.002]);
      spike(.066, [.336,.176,.036], [.471,.167,.017], [.585,.106,-.005], [.76,.094,-.077]);
      spike(.063, [.39,.098,.001], [.49,.058,.002], [.57,-.022,-.019], [.65,-.093,-.072]);
      spike(.046, [.398,.032,-.044], [.467,-.051,-.023], [.536,-.156,-.035], [.59,-.243,-.08]);
    }
  }, t => (1-t)**.98*(1+.046*Math.sin(28*t)), 16, 12);
  const mesh = new THREE.Mesh(geometry,material);
  mesh.renderOrder = -.215;
  return mesh;
}

// Cada recorrido empieza dentro de la palma, pasa por el nudillo y termina
// en una hoz. Eje X positivo hacia el centro para la mano izquierda.
const fingers = [
  [[-.13,-.09,0],[-.23,.32,.04],[-.19,.73,.02],[-.08,.85,.025],[.11,.92,.12],[.33,.921,.19],[.49,.88,.24]],
  [[0,-.09,.02],[.008,.27,.095],[.12,.53,.095],[.26,.59,.12],[.44,.59,.19],[.58,.56,.25],[.69,.48,.28]],
  [[.11,-.17,.01],[.24,.015,.12],[.385,.18,.15],[.49,.205,.17],[.60,.19,.22],[.71,.154,.27],[.781,.082,.31]],
];

function shadowHand(material,side,random) {
  const group = new THREE.Group();
  const mirror = path => path.map(([x,y,z]) => [-side*x,y,z]);
  const palm = relief(add => {
    add(mirror([[-.49,-.89,-.32],[-.23,-.49,-.16],[-.045,-.18,0],
      [.008,.04,.023],[-.026,.21,0]]),.275,-random());
  }, t => (.62+.42*smoothstep(t,.35,.77))*Math.sqrt(1-smoothstep(t,.75,1)));
  const base = new THREE.Mesh(palm,material);
  base.renderOrder = 2;
  group.add(base);
  const digits = fingers.map((path,i) => {
    const shape = relief(add => {
      add(mirror(path),.105+.009*random(),random());
    }, t => {
      const joint = .31*Math.exp(-((t-.45)**2)/.004);
      return (1.08-.37*t+joint)*Math.sqrt(Math.max(0,1-(Math.max(0,t-.85)/.15)**2));
    });
    const digit = new THREE.Mesh(shape,material);
    digit.renderOrder = 2;
    group.add(digit);
    return digit;
  });
  return { group, digits, side };
}

// En el mostrador sólo asoman dos puntos. La forma real revela las
// pupilas y los párpados encendidos bajo la misma estela de humo.
export function velkharethEyes(uniforms, trueForm = false) {
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, toneMapped: false,
    defines: trueForm ? { TRUE_FORM: 1 } : {},
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = position.xy;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D grain;
      uniform float gaze, drift;
      #ifndef TRUE_FORM
        uniform float eyeWhite;
      #endif
      void main() {
        vec2 p = vec2(abs(coord.x)-.192,coord.y);
        float u = clamp(p.x/.38,0.,1.);
        vec2 smoke = texture2D(grain,vec2(1.44*p.x-.29*drift,3.*p.y+.19*sign(coord.x))).rg-.5;
        float lag = sin(4.*(drift-.39*u))-sin(4.*drift);
        float bend = .076*u*u+.035*sign(coord.x)*lag+.048*u*smoke.r;
        float strand = abs(p.y-bend)/(.005+.012*u);
        float tail = smoothstep(-.003,.014,p.x)*(1.-smoothstep(.08,.38,p.x));
        float trail = tail*exp(-strand)*(.56+.41*smoke.g);
        #ifdef TRUE_FORM
          float x = p.x/.12;
          float line = p.y-.31*p.x-.025*x*x;
          float iris = length(vec2(p.x,line));
          vec2 cinders = texture2D(grain,p*vec2(5.,9.)+.13*smoke-.14*drift).gb-.5;
          float lid = abs(line+.009*smoke.r+.011*cinders.g)+.033*x*x;
          float eye = 1.-smoothstep(.018,.04,lid);
          float slit = smoothstep(.002,.007,abs(p.x)+.006*pow(abs(line)*32.,2.));
          vec3 fire = vec3(.85,.009,.003)*(.87+.53*cinders.r)+
            vec3(.77,.9,.64)*exp(-1460.*iris*iris)*(.97+.41*cinders.g);
          float halo = exp(-17.*length(vec2(p.x*.6,p.y-.27*p.x)))+.5*exp(-39.*lid);
          float haze = smoothstep(.0,.13,.22-abs(p.y))*(1.-smoothstep(.23,.39,p.x));
          vec3 red = eye*fire*slit + vec3(1.,.009,.004)*(
            (.27+.24*smoke.g+.12*cinders.g)*halo*haze+.79*trail*smoothstep(.035,.12,p.x));
        #else
          float d = length(p);
          float pixel = max(.0038,.82*fwidth(coord.x));
          float spark = 1.-smoothstep(.0,1.6*pixel,d);
          vec3 ember = vec3(1.,.032,.008)*(.87*exp(-124.*d)+.15*exp(-50.*d));
          vec3 red = ember+vec3(.95,.29,.1)*spark+vec3(1.,.008,.004)*trail;
          // El centro se aclara a rosa pálido y la estela conserva el rojo.
          float paleCore = .61*eyeWhite*(1.-smoothstep(.009,.034,d));
          red = mix(red,red.r*vec3(1.,.88,.92),paleCore);
        #endif
        gl_FragColor = vec4(red,gaze);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.18,.44),material);
  mesh.position.y = .344;
  mesh.renderOrder = -.2;
  return mesh;
}

export function buildVelkhareth(camera) {
  const root = new THREE.Group(), head = new THREE.Group();
  const uniforms = {
    drift: { value: 0 }, gaze: { value: 0 },
    reach: { value: 0 }, gape: { value: 0 }, engulf: { value: 0 },
    smile: { value: 1 }, chinDrop: { value: 0 }, halfGap: { value: 0 },
    focus: { value: new THREE.Vector3() }, aspect: { value: 1 },
    offset: { value: new THREE.Vector2() },
    roots: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
  };
  const shadow = buildShadow(uniforms);
  const random = seeded(693);
  const bone = enamel(uniforms), wood = heartwood(uniforms);
  const jaws = [-1,1].map(sign => jaw(bone,sign,random));
  const hands = [-1,1].map(side => shadowHand(wood,side,random));
  const crown = horns(uniforms), spines = skullSpines(crown.material), tunnel = throat(uniforms);
  head.add(shadow.smoke,crown,shadow.silhouette,spines,shadow.trail,velkharethEyes(uniforms,true),tunnel,...jaws);
  root.add(shadow.back,shadow.currents,head,...hands.map(hand => hand.group),shadow.veil);
  root.visible = false;
  camera.add(root);
  return { root, head, crown, spines, tunnel, jaws, hands, trail: shadow.trail, smoke: shadow.smoke, uniforms };
}

// Todas las posiciones se calculan desde el tiempo absoluto. Reproducir,
// detener o saltar fotogramas deja la misma pose que en el visor estático.
export function poseVelkhareth(r,t,resting = false) {
  const { root, head, crown, tunnel, jaws, hands, uniforms } = r.velkhareth;
  root.visible = t < 2.75;
  if (!root.visible) return;
  const projection = r.camera.projectionMatrix.elements;
  const aspect = projection[5]/projection[0];
  const framing = Math.min(1,aspect*1.13);
  const narrow = 1-smoothstep(aspect,.48,1.29);
  const width = Math.min(1.38,aspect/1.68);
  // XY en medias alturas de pantalla y Z en fracciones de la distancia
  // a cámara. La perspectiva conserva la misma profundidad al rotar el móvil.
  root.position.z = -3;
  root.scale.set(3/projection[5],3/projection[5],3);
  uniforms.aspect.value = aspect;
  uniforms.offset.value.set(projection[8],projection[9]);

  // El primer golpe ya está encima en cuatro fotogramas a 60 Hz.
  // Al tomar aire retrocede lo justo para volver a mostrar los cuernos.
  const reduced = r.jumpMotionPreference?.matches;
  const hit = smoothstep(t,0,VELKHARETH_IMPACT+.023);
  const breath = smoothstep(t,.18,.59);
  const roar = smoothstep(t,VELKHARETH_ROAR-.115,VELKHARETH_ROAR+.04);
  const rush = hit-breath+roar;
  const handEntry = delay => resting ? 1 : smoothstep(t,.012+delay,.145+delay);
  const smile = 1-hit;
  const cry = hit-.62*(breath-roar);
  const open = resting ? 1 : .68+.32*cry;
  const recoil = smoothstep(t,.93,1.36);
  const coil = smoothstep(t,1.34,2.08);
  const plunge = smoothstep(t,2.21,2.69);
  const engulf = smoothstep(t,2.3,2.73);
  const pulse = reduced ? 0 : Math.sin(37*t)*Math.sin(61*t)*rush*(1-plunge);
  uniforms.drift.value = t+.13*hit+.18*roar+.43*plunge;
  uniforms.gaze.value = (1+.31*rush+.1*pulse)*(1-smoothstep(t,2.14,2.48));
  uniforms.gape.value = open;
  uniforms.smile.value = smile;
  uniforms.reach.value = handEntry(0)+.17*coil+.43*plunge;
  uniforms.engulf.value = engulf;

  // Reservar los bordes para las astas durante el giro en vertical.
  // En la última embestida la boca sí debe sobrepasar el encuadre.
  const margin = .12*(1-smoothstep(aspect,.84,1.17))*rush*(1-plunge);
  const depth = resting ? .93 : 1.03-.08*hit-.34*rush+.22*recoil-.15*coil-.405*plunge+margin;
  const x = reduced ? 0 : framing*(.053*Math.sin(5*t)+.013*pulse)*(1-plunge);
  const y = (-.183+.12*narrow+.21*rush-.11*recoil+.09*coil)*(1-plunge);
  head.position.set(x*depth,y*depth,1-depth);
  head.scale.set(framing,framing,.74);
  // En vertical las puntas retroceden para dejar sitio a la inclinación.
  const portrait = 1-smoothstep(aspect,.84,1.58);
  crown.scale.set(1-.26*portrait,1,1+.32*portrait);
  if (reduced) head.rotation.set(0,0,0);
  else head.rotation.set(.053*Math.sin(9*t)+.03*pulse,.095*Math.sin(7*t),
    .033+.123*Math.sin(4*t)-.16*(rush-recoil)+.029*pulse);
  uniforms.focus.value.set(x,y,framing/depth);

  // La arcada inferior sigue a la superior, y después sigue abriéndose
  // mientras la masa entera se precipita a través de la cámara.
  const drop = resting ? 1 : .66+.34*cry;
  const lower = -.166-.072*drop-.04*(1-smile)-.205*cry-.046*coil-.16*plunge+.012*pulse;
  const upper = .038+.055*open+.148*cry+.014*coil+.05*plunge;
  // La sonrisa se recoge antes del grito. Las dos hileras y la garganta
  // se reducen juntas para que los colmillos no se atraviesen.
  const height = 1-.12*smile;
  const spread = 1.33+.13*smile+.06*coil+.21*plunge;
  uniforms.halfGap.value = (upper-lower)*.5;
  jaws[0].position.set(.009*Math.sin(14*t),lower,.026*drop);
  jaws[1].position.set(0,THREE.MathUtils.lerp(lower,upper,height),-.024*(1-open));
  uniforms.chinDrop.value = -.228-lower;
  jaws[0].rotation.set(-.17*drop+.065*Math.sin(t*12),-.065*coil,.042*Math.sin(t*13));
  jaws[1].rotation.set(.092*open,.064*coil,-.026*Math.sin(t*11));
  for (const jaw of jaws) jaw.scale.set(spread,height,1);
  tunnel.position.y = (jaws[1].position.y+jaws[0].position.y)*.5;
  tunnel.scale.set(.315*spread,(jaws[1].position.y-jaws[0].position.y)*.53,1);

  hands.forEach(({ group, digits, side },i) => {
    const delay = i*.025;
    const enter = handEntry(delay);
    const curl = smoothstep(t,1.23+delay,1.95+delay);
    const sweep = smoothstep(t,1.99+delay,2.51+delay);
    const wave = Math.sin(7*t+side)*enter;
    const depth = 1.19-.19*enter-.085*(rush-recoil)-.082*curl-.21*sweep;
    // La palma sube en diagonal desde su propia esquina inferior.
    const outward = .81+.42*(1-enter)-.036*rush-.06*sweep+.017*wave
      + narrow*.098*rush;
    const level = -.52-1.61*(1-enter)+.09*(rush-recoil)+.068*curl+.04*side+.023*wave+.03*narrow;
    group.position.set(side*aspect*outward*depth,level*depth,1-depth);
    group.scale.set(width*(1-.17*narrow),1-.22*narrow,.43);
    group.rotation.set(.05*wave,.09*side*curl,side*width*(.28*(1-enter)-.12*sweep));
    group.visible = enter > 0;

    digits.forEach((digit,j) => {
      const sway = Math.sin(6*t+1.32*j+side);
      const grip = smoothstep(t,1.85+.06*j,2.37+.06*j);
      digit.rotation.set(.075*sway+.25*grip,side*.07*sway,
        side*(.22*(1-enter)+.046*sway+.17*grip-.10*(rush-recoil)));
      // La neblina sigue a cada nudillo al cerrarse la mano.
      const anchor = uniforms.roots.value[3*i+j];
      anchor.set(...fingers[j][3]);
      anchor.x *= -side;
      anchor.applyQuaternion(digit.quaternion).multiply(group.scale)
        .applyQuaternion(group.quaternion).add(group.position);
      anchor.set(anchor.x/(aspect*(1-anchor.z)),anchor.y/(1-anchor.z),enter);
    });
  });
}
