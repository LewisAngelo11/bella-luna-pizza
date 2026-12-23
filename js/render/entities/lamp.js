import * as THREE from "three";
import { grainMap } from "../texUtils.js";

// Un plano por lámpara en una sola llamada. El velo se corta con la
// profundidad de muebles y personas. La posición Z ya está en coordenadas finales.
function shafts(r, lamps) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      grain: { value: grainMap() }, light: r.roomLight,
      drift: { value: 0 }, mist: { value: true },
    },
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    toneMapped: false,
    vertexShader: `
      varying vec2 pos;
      varying float cool;
      void main() {
        pos = vec2(uv.x*2.-1., .71-uv.y);
        cool = step(0.,instanceMatrix[3].z);
        gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D grain;
      uniform float drift, light;
      uniform bool mist;
      varying vec2 pos;
      varying float cool;
      void main() {
        vec2 p = pos;
        vec2 d = p*vec2(1.-.54*cool,3.);
        float intensity = .59*pow(max(0.,1.-length(d)),4.);
        intensity *= smoothstep(mix(-.285,-.065,cool),0.,p.y);
        if (mist) {
          vec2 flow = vec2(p.x*.056+drift*.003,p.y*.046-drift*.005);
          float wisp = texture2D(grain,flow).r-.5;
          float cone = .086+.24*cool+max(0.,p.y)*1.17;
          float beam = 1.-smoothstep(.34*cone,cone+.04,abs(p.x)+.024*wisp);
          intensity += beam*smoothstep(-.04,.02,p.y)*(1.-smoothstep(.05,.7,p.y))*(.21+.155*wisp);
        }
        vec3 tint = mix(vec3(1.,.57,.235),vec3(.36,.75,.91),cool);
        gl_FragColor = vec4(tint, intensity*light);
      }`,
  });
  const lights = [...lamps, [0,-4.63,3.17]];
  const beams = new THREE.InstancedMesh(new THREE.PlaneGeometry(),mat,lights.length);
  const plane = new THREE.Object3D();
  for (const [i,[x,z,y]] of lights.entries()) {
    const kitchen = z < 0;
    const height = kitchen ? 3.95 : 2.66;
    plane.scale.set(kitchen ? 3.9 : 2.72,height,1);
    plane.position.set(x,y-.15-height*.21,-z+(kitchen ? -.14 : .14));
    plane.rotation.y = Math.atan2(-x,z);
    plane.updateMatrix();
    beams.setMatrixAt(i,plane.matrix);
  }
  r.root.add(beams);
  return mat.uniforms;
}

export function buildLamp(r) {
  const shadeGeo = new THREE.CylinderGeometry(0.085, 0.39, 0.24, 18, 1, true);
  const shadeMat = r.mat(0x4f1c16, { side: THREE.DoubleSide, metalness: 0.38 });
  r.bulbMat = new THREE.MeshStandardMaterial({ color: 0xffd899, emissive: 0xffad49, emissiveIntensity: 3 });
  const bulbGeo = new THREE.SphereGeometry(0.085, 10, 8);
  const lamps = [[-2.7, 6.1, 2.51], [2.6, 6.8, 2.51], [0.4, 9.3, 2.34]];
  r.shafts = shafts(r,lamps);
  for (const [x, z, y] of lamps) {
    r.box(0.029, 3.3 - y, 0.029, r.mats.metalDark, x, (3.3 + y) / 2, z);
    const shade = new THREE.Mesh(shadeGeo, shadeMat);
    shade.position.set(x, y, z);
    const bulb = new THREE.Mesh(bulbGeo, r.bulbMat);
    bulb.position.set(x, y - 0.142, z);
    r.root.add(bulb, shade);
  }
}
