// Loads every scan, turns it to face +z, stands it on y = 0 and scales it to a known size, so the game never cares how it was scanned.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// One unit is a decimetre: 1 = 10 cm on the table.
// turn: rotation that makes the scan face +z. len: longest side in units. legs: where the shader finds the legs
// (x: how far from the middle they start, y: how high they reach, z0..z1: front and back limits), all as a share of len.
export const BUGS = {
  lady:   { file: 'lady',   turn: -Math.PI / 2, len: .52, rough: .28, legs: { x: .30, y: .26, z0: -.6, z1: .6 }, stride: .10, wave: 9 },
  blaps:  { file: 'blaps',  turn: Math.PI / 2,  len: .74, rough: .3,  legs: { x: .17, y: .42, z0: -.6, z1: .5 }, stride: .08, wave: 9 },
  fly:    { file: 'fly',    turn: -Math.PI / 2, len: .62, rough: .45, legs: { x: .16, y: .22, z0: -.6, z1: .6 }, stride: .03, wave: 8 },
  hornet: { file: 'hornet', turn: Math.PI / 2,  len: .95, rough: .38, legs: { x: .13, y: .38, z0: -.6, z1: .4 }, stride: .03, wave: 8 },
  rhino:  { file: 'rhino',  turn: Math.PI / 2,  len: 1.15, rough: .26, legs: { x: .18, y: .32, z0: -.6, z1: .3 }, stride: .08, wave: 11 },
  crab:   { file: 'crab',   turn: 0,            len: 1.35, rough: .34, legs: { x: .24, y: .5, z0: -.6, z1: .06 }, stride: .07, wave: 13, side: true },
  cray:   { file: 'cray',   turn: Math.PI / 2,  len: 2.7, rough: .36, legs: { x: .09, y: .2, z0: -.12, z1: .2 }, stride: .05, wave: 16, tail: .06 },
};
export const FOOD = {
  cake: { size: 1.65 }, croissant: { size: 1.15 }, apple: { size: .78 }, kiwi: { size: .62 }, lime: { size: .56 }, lemon: { size: .66 }, lychee: { size: .44 },
};

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** all meshes of a file as one float geometry each, with the node transforms baked in */
async function parts(file) {
  const res = await fetch(new URL(`../assets/models/${file}.json`, import.meta.url)); if (!res.ok) throw new Error(`${file}: ${res.status}`);
  const text = atob((await res.json()).glb), bytes = Uint8Array.from(text, (c) => c.charCodeAt(0)); // a .glb kept as base64, because some hosts will not serve .glb
  const gltf = await loader.parseAsync(bytes.buffer, '');
  gltf.scene.updateMatrixWorld(true);
  const out = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(o.geometry.attributes)) {
      if (name === 'tangent') continue;
      const n = name === 'color' ? 3 : a.itemSize, f = new Float32Array(a.count * n);
      for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a.getComponent(i, c);
      g.setAttribute(name, new THREE.BufferAttribute(f, n));
    }
    g.setIndex(o.geometry.index); g.applyMatrix4(o.matrixWorld);
    out.push({ g, m: o.material, name: o.name });
  });
  return out;
}

function stand(list, turn, size) {
  const box = new THREE.Box3(), m = new THREE.Matrix4().makeRotationY(turn);
  for (const p of list) { p.g.applyMatrix4(m); p.g.computeBoundingBox(); box.union(p.g.boundingBox); }
  const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), k = size / Math.max(s.x, s.y, s.z);
  m.makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z));
  for (const p of list) { p.g.applyMatrix4(m); p.g.computeBoundingBox(); p.g.computeBoundingSphere(); }
  return s.multiplyScalar(k);
}

/** the scans have no bones, so the legs walk in the vertex shader: everything outside the body swings in a travelling wave */
function gait(mat, spec, U) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uLeg: { value: new THREE.Vector4(spec.legs.x, spec.legs.y, spec.legs.z0, spec.legs.z1) }, uGait: { value: new THREE.Vector4(spec.stride, spec.wave, spec.side ? 1 : 0, spec.tail || 0) }, uLen: { value: spec.len } });
    sh.vertexShader = 'uniform vec4 uLeg, uGait; uniform float uStep, uLen, uKick;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = position; {
        vec3 n = position / uLen; float ax = abs(n.x);
        float m = smoothstep(uLeg.x, uLeg.x * 1.7, ax) * (1. - smoothstep(uLeg.y, uLeg.y + .08, n.y)) * smoothstep(uLeg.z, uLeg.z + .06, n.z) * (1. - smoothstep(uLeg.w, uLeg.w + .06, n.z));
        float ph = uStep + n.z * uGait.y * 2.2 + (n.x > 0. ? 3.14159 : 0.), low = 1. - smoothstep(0., uLeg.y + .1, n.y) * .6;
        float swing = sin(ph) * uGait.x * m * low * uKick, lift = max(0., cos(ph)) * uGait.x * .7 * m * low * uKick;
        if (uGait.z > .5) transformed.x += swing * uLen; else transformed.z += swing * uLen;
        transformed.y += lift * uLen;
        float t = max(0., -n.z - .05); transformed.y += uGait.w * t * t * 9. * (sin(uStep * .35) + .6) * uLen;
      }`);
    sh.fragmentShader = 'uniform float uFlash;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vec3(1.6, 1.45, 1.2), uFlash);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'gait' + (mat.map ? 1 : 0) + (mat.vertexColors ? 1 : 0);
}

export async function loadAll(onProgress) {
  const jobs = [...Object.entries(BUGS).map(([k, s]) => ['bug', k, s]), ...Object.entries(FOOD).map(([k, s]) => ['food', k, s]), ['prop', 'plate'], ['prop', 'tea']];
  const lib = { bug: {}, food: {}, prop: {} }; let done = 0;
  await Promise.all(jobs.map(async ([kind, k, spec]) => {
    const list = await parts(spec?.file || k);
    if (kind === 'bug') lib.bug[k] = { ...spec, list, size: stand(list, spec.turn, spec.len) };
    else if (kind === 'food') lib.food[k] = { ...spec, list, size: stand(list, 0, spec.size) };
    else lib.prop[k] = { list, size: stand(list, 0, k === 'plate' ? 2.15 : 9) };
    onProgress(++done / jobs.length);
  }));
  for (const f of [...Object.values(lib.food), ...Object.values(lib.prop)]) for (const p of f.list) { p.m.envMapIntensity = 1; p.m.side = THREE.FrontSide; p.m.shadowSide = THREE.DoubleSide; }
  return lib;
}

export function makeBug(lib, kind) {
  const b = lib.bug[kind], U = { uStep: { value: Math.random() * 9 }, uKick: { value: 1 }, uFlash: { value: 0 } }, body = new THREE.Group();
  for (const p of b.list) {
    const m = new THREE.MeshStandardMaterial({ map: p.m.map || null, vertexColors: !!p.g.attributes.color, roughness: b.rough, metalness: 0, envMapIntensity: 1.15, alphaTest: kind === 'fly' ? .35 : 0, side: kind === 'fly' ? THREE.DoubleSide : THREE.FrontSide });
    m.shadowSide = THREE.DoubleSide; gait(m, b, U);
    const mesh = new THREE.Mesh(p.g, m); mesh.castShadow = true; mesh.receiveShadow = true; mesh.position.y = -b.size.y / 2; mesh.frustumCulled = false; body.add(mesh);
  }
  return { body, U, size: b.size };
}
export function makeStill(entry) {
  const g = new THREE.Group();
  for (const p of entry.list) { const m = new THREE.Mesh(p.g, p.m); m.castShadow = m.receiveShadow = true; g.add(m); }
  return g;
}
