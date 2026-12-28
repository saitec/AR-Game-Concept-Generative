// Dust, crumbs, stains, the slam ring and the flick trail.
import * as THREE from 'three';
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);

export function blobTexture(stops, size = 64) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [k, v] of stops) g.addColorStop(k, v); x.fillStyle = g; x.fillRect(0, 0, size, size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const a = rnd(6.28), r = rnd(30), px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r, R = rnd(34, 14), g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  return new THREE.CanvasTexture(c);
}
function stainTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff';
  x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, r = 26 + Math.sin(a * 5) * 5 + Math.sin(a * 9 + 1) * 4 + Math.sin(a * 3 + 2) * 5; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.fill();
  for (let i = 0; i < 15; i++) { const a = rnd(6.28), r = rnd(58, 34); x.beginPath(); x.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, rnd(4.5, 1), 0, 7); x.fill(); }
  return new THREE.CanvasTexture(c);
}

export class Fx {
  constructor(root) {
    this.root = root; this.puffs = []; this.bits = []; this.rings = []; this.stains = []; this.shake = 0;
    const N = 160; this.N = N; const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.pa = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.pc = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.pr = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
    g.setAttribute('aP', this.pa); g.setAttribute('aC', this.pc); g.setAttribute('aR', this.pr); g.instanceCount = 0;
    this.pg = g; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: puffTexture() } },
      vertexShader: 'attribute vec4 aP, aC; attribute float aR; varying vec2 v; varying vec4 c; void main(){ v = uv; c = aC; vec4 p = modelViewMatrix * vec4(aP.xyz, 1.); float s = length(modelMatrix[0].xyz), a = sin(aR), b = cos(aR); p.xy += mat2(b, a, -a, b) * position.xy * aP.w * s; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform sampler2D t; varying vec2 v; varying vec4 c; void main(){ float a = texture2D(t, v).a; gl_FragColor = vec4(c.rgb, a * c.a); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 20; root.add(mesh);
    this.BN = 180; this.bm = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .9 }), this.BN); this.bm.castShadow = true; this.bm.frustumCulled = false; this.bm.count = 0; root.add(this.bm); this.bm.setColorAt(0, new THREE.Color());
    this.stainT = stainTexture(); this.stainG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.ringT = blobTexture([[0, 'rgba(255,255,255,0)'], [.62, 'rgba(255,255,255,0)'], [.9, 'rgba(255,255,255,.75)'], [.95, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']], 256); this.ringG = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); this.D = new THREE.Object3D();
    this.starT = blobTexture([[0, 'rgba(255,255,255,1)'], [.25, 'rgba(255,235,170,.9)'], [1, 'rgba(255,170,40,0)']]);
  }
  dust(p, n = 6, { size = .5, color = 0xcbb89a, up = .6, spread = 1.2, life = .8, alpha = .8 } = {}) {
    const c = new THREE.Color(color); for (let i = 0; i < n; i++) { const a = rnd(6.28), s = rnd(spread); this.puffs.push({ p: new THREE.Vector3(p.x, Math.max(p.y, .04), p.z), v: new THREE.Vector3(Math.cos(a) * s, rnd(up, up * .2), Math.sin(a) * s), s: size * rnd(1.2, .6), t: 0, life: life * rnd(1.2, .7), c, a: alpha, r: rnd(6.28), w: rnd(1, -1) }); }
    if (this.puffs.length > this.N) this.puffs.splice(0, this.puffs.length - this.N);
  }
  crumbs(p, n = 8, colors = [0x6b4a2b], { size = .035, up = 3, spread = 2.2 } = {}) {
    for (let i = 0; i < n; i++) { const a = rnd(6.28), s = rnd(spread); this.bits.push({ p: new THREE.Vector3(p.x, p.y + .05, p.z), v: new THREE.Vector3(Math.cos(a) * s, rnd(up, up * .3), Math.sin(a) * s), s: size * rnd(1.5, .5), t: 0, life: rnd(2.4, 1.2), r: new THREE.Vector3(rnd(6), rnd(6), rnd(6)), w: rnd(14, -14), c: new THREE.Color(colors[i % colors.length]) }); }
    if (this.bits.length > this.BN) this.bits.splice(0, this.bits.length - this.BN);
  }
  flash(p, size = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.starT, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true })); s.position.copy(p); this.root.add(s); this.rings.push({ o: s, t: 0, life: .16, f: (k) => { s.scale.setScalar(size * (.5 + k * .8)); s.material.opacity = 1 - k; } }); }
  ring(p, to = 3, color = 0xffffff, life = .6, a = .8) {
    const m = new THREE.Mesh(this.ringG, new THREE.MeshBasicMaterial({ map: this.ringT, color, transparent: true, depthWrite: false })); m.position.set(p.x, .025, p.z); this.root.add(m);
    this.rings.push({ o: m, t: 0, life, f: (k) => { const e = 1 - (1 - k) ** 3; m.scale.set(.1 + e * to, 1, .1 + e * to); m.material.opacity = (1 - k) * a; } });
  }
  stain(p, size, color) {
    const m = new THREE.Mesh(this.stainG, new THREE.MeshStandardMaterial({ map: null, alphaMap: null, color, transparent: true, depthWrite: false, roughness: .25, opacity: .55 })); m.material.map = this.stainT; m.position.set(p.x, .012 + this.stains.length % 8 * .0012, p.z); m.rotation.y = rnd(6.28); m.scale.setScalar(size * rnd(1.2, .8)); m.receiveShadow = true; m.renderOrder = 2; this.root.add(m);
    this.stains.push(m); if (this.stains.length > 22) { const o = this.stains.shift(); this.root.remove(o); o.material.dispose(); }
  }
  clear() { for (const s of this.stains) this.root.remove(s); for (const r of this.rings) this.root.remove(r.o); this.stains = []; this.rings = []; this.puffs = []; this.bits = []; }
  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 2.6); let i = 0;
    this.puffs = this.puffs.filter((q) => (q.t += dt) < q.life);
    for (const q of this.puffs) { const k = q.t / q.life; q.v.multiplyScalar(1 - dt * 3); q.v.y += dt * .25; q.p.addScaledVector(q.v, dt); this.pa.setXYZW(i, q.p.x, q.p.y, q.p.z, q.s * (.5 + k * 1.4)); this.pc.setXYZW(i, q.c.r, q.c.g, q.c.b, q.a * (1 - k) * Math.min(1, k * 8)); this.pr.setX(i, q.r + q.w * q.t); i++; }
    this.pg.instanceCount = i; this.pa.needsUpdate = this.pc.needsUpdate = this.pr.needsUpdate = true; i = 0;
    this.bits = this.bits.filter((q) => (q.t += dt) < q.life);
    for (const q of this.bits) {
      q.v.y -= 11 * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < q.s * .5) { q.p.y = q.s * .5; if (q.v.y < 0) { q.v.y *= -.3; q.v.x *= .6; q.v.z *= .6; q.w *= .5; } }
      q.r.x += q.w * dt; this.D.position.copy(q.p); this.D.rotation.set(q.r.x, q.r.y, q.r.z); this.D.scale.setScalar(q.s * Math.min(1, (q.life - q.t) * 4)); this.D.updateMatrix(); this.bm.setMatrixAt(i, this.D.matrix); this.bm.setColorAt(i, q.c); i++; }
    this.bm.count = i; this.bm.instanceMatrix.needsUpdate = true; this.bm.instanceColor.needsUpdate = true;
    this.rings = this.rings.filter((r) => { r.t += dt; const k = r.t / r.life; if (k >= 1) { this.root.remove(r.o); r.o.material.dispose(); return false; } r.f(k); return true; });
  }
}
