import * as THREE from "three";
import { grainMap } from "./texUtils.js";

// El suelo, el techo y la pared ocupan casi toda la pantalla. Se dibujan con
// la luz del local y el grano del espectro sin pasar por las cinco luces PBR.
const vertexShader = `
  varying vec3 world;
  varying vec2 st;
  void main() {
    vec4 p = vec4(position, 1.);
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
    #endif
    world = (modelMatrix * p).xyz;
    st = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
  }`;

export function roomSurfaces(r, plaster, tiles) {
  const light = r.roomLight = { value: 1 };
  const flash = r.stormLight = { value: 0 };
  const ovenOrigin = { value: new THREE.Vector2() };
  const fire = r.fireLight = { value: 1 };
  const grain = { value: grainMap() };
  const wall = new THREE.ShaderMaterial({
    uniforms: { ovenOrigin, flash, grain, light, fire, plaster: { value: plaster } },
    toneMapped: false, vertexShader,
    fragmentShader: `
      varying vec3 world;
      uniform vec2 ovenOrigin;
      uniform float light, fire, flash;
      uniform sampler2D grain, plaster;
      float pool(vec3 d) {
        float p = 1./(1. + dot(d,d));
        return p*p;
      }
      void main() {
        vec3 p = world;
        bool ceiling = p.y >= 3.299;
        vec2 uv = ceiling ? p.xz : vec2(abs(p.x) > 5.56 ? p.z : p.x, p.y);
        float stain = texture2D(grain, uv*.047).r - .5;
        float water = texture2D(grain, uv*vec2(.32,.019)).r - .5;
        float paint = texture2D(plaster, uv*vec2(.36,.28)).r;
        float patina = .59 + 3.5*paint + .27*stain + .22*water;
        float joint = abs(fract(uv.x*3.33)-.5);
        float board = 1. - .49*smoothstep(.427,.5,joint);
        float corners = min(5.58-abs(p.x),min(7.06-p.z,13.075+p.z));
        float panel = 1.-smoothstep(1.1,1.16,p.y);
        if (ceiling) {
          float beam = abs(fract(p.x/1.8)-.5);
          patina *= (.33+.67*smoothstep(.04,.22,beam))*board;
          patina *= .42+.58*smoothstep(.0,.62,corners);
        } else {
          patina *= (.33+.67*smoothstep(0.,.58,min(p.y,3.3-p.y)));
          patina *= mix(1.,board*.59,panel);
        }
        // Luz indirecta de las lámparas, el neón, la ventana y la cocina.
        float warm = pool((p-vec3(-2.7,2.6,-6.1))*.43)
                   + pool((p-vec3(2.6,2.6,-6.8))*.43)
                   + pool((p-vec3(.4,2.5,-9.3))*.48);
        float moon = pool((p-vec3(-2.9,2.45,-12.1))*vec3(.26,.43,.32));
        float tube = pool((p-vec3(0.,3.19,4.63))*vec3(.47,.45,.65));
        float exitSign = pool((p-vec3(0.,2.95,7.))*vec3(.67,1.4,1.2));
        float oven = pool((p-vec3(ovenOrigin.x,1.5,ovenOrigin.y-1.85))*.35);
        vec3 c = vec3(.025,.033,.051) + vec3(.053,.042,.034)*light;
        c += vec3(.365,.14,.044)*warm*light + vec3(.095,.32,.47)*moon;
        c += vec3(.18,.37,.41)*tube*light + vec3(.49,.035,.014)*exitSign;
        c += vec3(.31,.09,.03)*oven*fire;
        c += flash*vec3(.38,.58,.91)*pool((p-vec3(-2.6,1.9,-11.))*vec3(.15,.18,.12));
        gl_FragColor = vec4(c*patina,1.);
      }`,
  });
  const floor = new THREE.ShaderMaterial({
    uniforms: { ovenOrigin, flash, light, fire, grain, tiles: { value: tiles }, illumination: { value: null } },
    toneMapped: false, vertexShader,
    fragmentShader: `
      varying vec3 world;
      varying vec2 st;
      uniform sampler2D illumination, tiles, grain;
      uniform vec2 ovenOrigin;
      uniform float light, fire, flash;
      void main() {
        vec3 tile = sqrt(texture2D(tiles,st*vec2(9.,12.)).rgb);
        float wear = texture2D(grain,world.xz*vec2(.15,.46)).r - .5;
        vec3 pool = texture2D(illumination,st+vec2(wear*.002,0.)).rgb;
        vec2 d = (world.xz-(ovenOrigin-vec2(0.,1.53)))*vec2(1.55,1.05);
        float heat = fire/(1.+dot(d,d));
        vec3 spec = pool*pool * (.32+.28*wear);
        vec3 c = (tile*vec3(1.32,1.52,1.87)+.079) * pool + spec;
        c *= mix(vec3(.33,.48,.68),vec3(.83,.91,.99),light);
        c += vec3(.58,.134,.025)*heat*(.12+tile.r+heat*.5);
        c += flash*vec3(.32,.54,.87)*(tile.r+.24)/(1.+.14*pow(abs(world.x+2.6),2.)+.02*(world.z+12.)*(world.z+12.));
        gl_FragColor = vec4(c*(1.+.21*wear),1.);
      }`,
  });
  return { wall, floor };
}
