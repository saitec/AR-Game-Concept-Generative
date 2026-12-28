// The tabletop and the holes in it. One invisible sheet writes depth everywhere except inside the holes,
// so whatever is under the table can only be seen through them: on a real table the camera picture stays, and opens.
import * as THREE from 'three';
export const MAXH = 5;
const HOLES = /* glsl */`
  uniform vec4 uHoles[${MAXH}];
  float holeD(vec2 p){ float d = 9.; for (int i = 0; i < ${MAXH}; i++) { vec4 h = uHoles[i]; if (h.z < .001) continue; vec2 q = p - h.xy; float a = atan(q.y, q.x);
    float w = 1. + .07 * sin(a * 3. + h.w) + .05 * sin(a * 7. + h.w * 2.3) + .035 * sin(a * 13. + h.w * 4.1); d = min(d, length(q) - h.z * w); } return d; }`;

function noiseCanvas(size, fn) { const c = document.createElement('canvas'); c.width = c.height = size; fn(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const dirtTexture = () => noiseCanvas(256, (x, s) => {
  x.fillStyle = '#4a3323'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) { const v = Math.random(); x.fillStyle = v < .5 ? `rgba(25,14,8,${.1 + Math.random() * .3})` : `rgba(${120 + Math.random() * 60 | 0},${85 + Math.random() * 40 | 0},${52 + Math.random() * 30 | 0},${.1 + Math.random() * .4})`; const r = Math.random() ** 3 * 7 + .7; x.beginPath(); x.arc(Math.random() * s, Math.random() * s, r, 0, 7); x.fill(); }
});
const crackTexture = () => noiseCanvas(512, (x, s) => {
  const m = s / 2, R = s * .27; x.lineCap = 'round';
  const crack = (px, py, a, len, w) => { x.beginPath(); x.moveTo(px, py); let n = Math.ceil(len / 9); for (let i = 0; i < n; i++) { a += (Math.random() - .5) * .9; px += Math.cos(a) * 9; py += Math.sin(a) * 9; x.lineTo(px, py); if (Math.random() < .2 && w > 1.6) { x.lineWidth = w; x.stroke(); crack(px, py, a + (Math.random() < .5 ? .8 : -.8), len * .4, w * .6); x.beginPath(); x.moveTo(px, py); } } x.lineWidth = w; x.stroke(); };
  const g = x.createRadialGradient(m, m, R * .8, m, m, R * 1.5); g.addColorStop(0, 'rgba(20,10,5,.75)'); g.addColorStop(1, 'rgba(20,10,5,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s);
  x.strokeStyle = 'rgba(22,12,7,.88)'; for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + Math.random() * .4; crack(m + Math.cos(a) * R * .85, m + Math.sin(a) * R * .85, a, 40 + Math.random() * 90, 2 + Math.random() * 3); }
  for (let i = 0; i < 240; i++) { const a = Math.random() * 6.283, r = R * (.95 + Math.random() ** 2 * .85); x.fillStyle = `rgba(${60 + Math.random() * 50 | 0},${40 + Math.random() * 30 | 0},24,${.4 + Math.random() * .5})`; x.beginPath(); x.arc(m + Math.cos(a) * r, m + Math.sin(a) * r, .6 + Math.random() * 2.2, 0, 7); x.fill(); }
});

export class Table {
  constructor(root) {
    this.root = root; this.U = { uHoles: { value: Array.from({ length: MAXH }, () => new THREE.Vector4()) } }; this.holes = [];
    const flat = new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2);
    this.sheet = new THREE.Mesh(flat, this.cut(new THREE.MeshBasicMaterial({ colorWrite: false }))); this.sheet.renderOrder = -10; this.sheet.frustumCulled = false;
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), this.cut(new THREE.ShadowMaterial({ opacity: .42, depthWrite: false }))); this.shade.position.y = .004; this.shade.receiveShadow = true; this.shade.renderOrder = 1;
    root.add(this.sheet, this.shade); this.dirt = dirtTexture(); this.dirt.wrapS = this.dirt.wrapT = THREE.RepeatWrapping; this.crack = crackTexture(); this.chip = new THREE.MeshStandardMaterial({ color: 0xe9dfd0, roughness: .8, side: THREE.DoubleSide });
  }
  cut(mat, edge = false) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uHoles = this.U.uHoles; sh.vertexShader = 'varying vec2 vT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vT = position.xz;');
      sh.fragmentShader = 'varying vec2 vT;\n' + HOLES + '\n' + sh.fragmentShader.replace('void main() {', 'void main() { float hd = holeD(vT); if (hd < 0.) discard;');
      if (edge) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(.25, .17, .12), vec3(1.), smoothstep(.0, .07, hd));');
    };
    mat.customProgramCacheKey = () => 'cut' + mat.type + edge; return mat;
  }
  open(x, z, r, onOpen) {
    const seed = Math.random() * 9, g = new THREE.Group(), pts = []; g.position.set(x, 0, z);
    for (let i = 0; i <= 14; i++) { const k = i / 14; pts.push(new THREE.Vector2(Math.max(.001, 1.3 * Math.cos(k * 1.5) ** .6), -k * 1.15 - (k > 0 ? .02 : 0))); } pts.push(new THREE.Vector2(.001, -1.2));
    const bowl = new THREE.LatheGeometry(pts, 40), P = bowl.attributes.position, C = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), y = P.getY(i), n = 1 + .07 * Math.sin(a * 5 + y * 7 + seed) + .05 * Math.sin(a * 11 - y * 13); P.setX(i, P.getX(i) * n); P.setZ(i, P.getZ(i) * n); const k = Math.max(.04, 1 + y * 1.05); C.set([k, k, k], i * 3); }
    bowl.setAttribute('color', new THREE.BufferAttribute(C, 3)); bowl.computeVertexNormals();
    const inside = new THREE.Mesh(bowl, new THREE.MeshStandardMaterial({ map: this.dirt, vertexColors: true, color: 0x8c8078, roughness: 1, side: THREE.DoubleSide, envMapIntensity: .5 })); inside.renderOrder = -5;
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 3.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.crack, transparent: true, depthWrite: false })); rim.position.y = .007; rim.rotation.y = Math.random() * 6; rim.renderOrder = 1;
    g.add(inside, rim); const chips = [];
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * 6.283 + Math.random() * .4, w = .16 + Math.random() * .16, l = .2 + Math.random() * .22, s = new THREE.Shape([new THREE.Vector2(-w, 0), new THREE.Vector2(w, .02), new THREE.Vector2(w * (Math.random() * .8 - .2), l), new THREE.Vector2(-w * .5, l * .8)]);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .035, bevelEnabled: false }), this.chip), pv = new THREE.Group(); m.rotation.x = Math.PI / 2; pv.add(m); pv.position.set(Math.cos(a) * 1.04, .035, Math.sin(a) * 1.04); pv.rotation.order = 'YXZ'; pv.rotation.y = Math.PI / 2 - a; m.castShadow = m.receiveShadow = true; pv.scale.setScalar(1 / Math.max(.6, r) * .75); g.add(pv); chips.push({ pv, tilt: -.25 - Math.random() * .75 });
    }
    const h = { x, z, r, seed, g, k: 0, to: 1, chips, slot: 0, onOpen }; while (this.holes.some((o) => o.slot === h.slot)) h.slot++;
    this.root.add(g); this.holes.push(h); return h;
  }
  close(h) { h.to = 0; }
  /** how high the surface is at a point: 0 on the table, down into a hole */
  height(x, z) { for (const h of this.holes) { const d = Math.hypot(x - h.x, z - h.z), r = h.r * h.k; if (d < r) return -1.05 * h.r * (1 - (d / r) ** 2); } return 0; }
  clear() { for (const h of this.holes) { this.root.remove(h.g); this.U.uHoles.value[h.slot].set(0, 0, 0, 0); } this.holes = []; }
  update(dt) {
    for (const h of [...this.holes]) {
      h.t = (h.t || 0) + dt; const sp = h.to > h.k ? 5 : 3; h.k += Math.sign(h.to - h.k) * Math.min(Math.abs(h.to - h.k), dt * sp * .55); const e = h.to ? 1 - (1 - h.k) ** 4 : h.k, r = h.r * e;
      this.U.uHoles.value[h.slot].set(h.x, h.z, Math.max(0, r), h.seed); h.g.scale.set(Math.max(.001, r), Math.max(.001, h.r * e), Math.max(.001, r)); for (const c of h.chips) c.pv.rotation.x = c.tilt * e;
      if (!h.to && h.k <= .001) { this.root.remove(h.g); this.U.uHoles.value[h.slot].set(0, 0, 0, 0); this.holes.splice(this.holes.indexOf(h), 1); }
    }
  }
}
