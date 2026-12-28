// The rules: bugs come out of holes, take the lunch and carry it underground. You flick them.
import * as THREE from 'three';
import { BUGS, makeBug, makeStill } from './assets.js';
import { play } from './audio.js';
import { blobTexture } from './fx.js';
const V3 = THREE.Vector3, rnd = (a = 1, b = 0) => b + Math.random() * (a - b), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
const turnTo = (a, b, m) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + clamp(d, -m, m); };
const Y = new V3(0, 1, 0);

export const STATS = {
  lady:   { hp: 1, speed: 1.15, mass: .5, pts: 10, r: .24, juice: 0xc98a1e },
  blaps:  { hp: 1, speed: 1.5, mass: .8, pts: 15, r: .3, juice: 0x5a4a22 },
  fly:    { hp: 1, speed: 2.2, mass: .4, pts: 20, r: .3, juice: 0x6d7a2a, wings: true },
  hornet: { hp: 2, speed: 2.4, mass: .7, pts: 40, r: .42, juice: 0xc98a1e, wings: true },
  rhino:  { hp: 3, speed: .95, mass: 2, pts: 50, r: .46, juice: 0x5a3a1a },
  crab:   { hp: 3, speed: 1.35, mass: 1.7, pts: 60, r: .56, juice: 0x5b7f86 },
  cray:   { hp: 14, speed: .5, mass: 12, pts: 500, r: .85, juice: 0x9a5a34 },
};
// hole count, then who comes: [kind, how many, first second, gap, how many climb out together]
export const WAVES = [
  { name: 'Ladybirds', tip: 'Swipe across a bug to flick it off', holes: 1, list: [['lady', 10, 0, 1.15]] },
  { name: 'Beetles', tip: 'Flick one bug into another for a strike', holes: 2, list: [['lady', 9, 0, .85, 3], ['blaps', 12, 4, .8, 3]] },
  { name: 'Flies', tip: 'They lift food into the air. Hit them anywhere', holes: 2, list: [['fly', 9, 0, 1.5], ['blaps', 15, 3, .8, 3]] },
  { name: 'The heavy one', tip: 'Rhinoceros beetles take three hits', holes: 3, list: [['rhino', 4, 0, 4.6], ['lady', 20, 2, .7, 4], ['blaps', 8, 9, .9, 2]] },
  { name: 'Hornets', tip: 'They go for your face. Swat them first', holes: 3, list: [['hornet', 6, 0, 3.2], ['fly', 8, 3, 1.9], ['blaps', 18, 4, .85, 3]] },
  { name: 'Crabs', tip: 'Claws block the front. Flick from the side', holes: 4, list: [['crab', 6, 0, 3], ['rhino', 3, 6, 5], ['lady', 24, 2, .75, 4]] },
  { name: 'The crayfish', tip: 'Knock bugs into it. It wants the cake', holes: 3, boss: true, list: [['cray', 1, .6, 1], ['blaps', 27, 3, 1.05, 3], ['lady', 18, 9, 1.4, 3]] },
];
const LUNCH = ['croissant', 'lychee', 'apple', 'kiwi', 'lemon', 'lime', 'lychee'];

export class Game {
  constructor({ lib, root, table, fx, hooks }) {
    Object.assign(this, { lib, root, table, fx, hooks }); this.bugs = []; this.items = []; this.queue = []; this.blocks = []; this.state = 'idle'; this.time = 0; this.score = 0; this.combo = 0; this.comboT = 0; this.meter = 0; this.wave = 0; this.eye = new V3(0, 5, 5); this.slow = 0;
    this.dimT = blobTexture([[0, 'rgba(20,6,3,.8)'], [.45, 'rgba(20,6,3,.5)'], [.75, 'rgba(20,6,3,.14)'], [1, 'rgba(20,6,3,0)']]); this.dimG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.plate = makeStill(lib.prop.plate); { const s = this.dim(lib.prop.plate.size.x * 1.02, lib.prop.plate.size.z * 1.02); s.position.y = .006; root.add(s); } root.add(this.plate); this.layout();
  }
  layout() {
    for (const it of this.items) this.root.remove(it.g, it.dim); this.items = [];
    const add = (kind, x, z, y = 0) => { const e = this.lib.food[kind], m = makeStill(e), g = new THREE.Group(); m.position.y = -e.size.y / 2; g.add(m); const home = new V3(x, y + e.size.y / 2, z); g.position.copy(home); g.rotation.y = rnd(TAU); const dim = this.dim(e.size.x * 1.15, e.size.z * 1.15); this.root.add(g, dim); this.items.push({ kind, g, dim, home, h: e.size.y, r: Math.max(e.size.x, e.size.z) / 2, state: 'home', by: null, v: new V3(), t: 0, i: this.items.length }); };
    add('cake', 0, 0, .1); LUNCH.forEach((k, i) => { const a = i / LUNCH.length * TAU + .45; add(k, Math.cos(a) * 1.62, Math.sin(a) * 1.62); });
  }
  /** the soft dark patch where a thing meets the table; fades as it lifts off */
  dim(x, z) { const m = new THREE.Mesh(this.dimG, new THREE.MeshBasicMaterial({ map: this.dimT, transparent: true, depthWrite: false })); m.scale.set(x, 1, z); m.renderOrder = 1; return m; }
  ground(m, p, h, yaw, show) { const up = p.y - h / 2; m.visible = show && up < 1.6 && this.table.height(p.x, p.z) > -.02; m.position.set(p.x, .008, p.z); m.rotation.y = yaw; m.material.opacity = .85 * Math.max(0, 1 - Math.max(0, up) / 1.6) ** 2; }
  start(endless = false) {
    this.reset(); this.state = 'play'; this.wave = -1; this.lostAt = 0; this.score = 0; this.best = 0; this.kos = 0; this.strikes = 0; this.meter = 0; this.endless = endless; this.layout(); this.next();
  }
  reset() { for (const b of this.bugs) this.root.remove(b.g, b.dim); this.bugs = []; this.queue = []; this.table.clear(); this.fx.clear(); this.combo = 0; this.boss = null; }
  /** a few harmless bugs wandering round the lunch behind the title */
  attract() { this.reset(); this.state = 'attract'; this.layout(); const spots = [['rhino', -.9, 2.75, 1.9], ['crab', 2.4, 1.5, -.5], ['hornet', .9, 2.5, 0], ['lady', .35, 3.1, 2.6], ['blaps', -2.5, 1.2, 1], ['lady', -1.9, 2.6, 1.2], ['fly', 1.7, 2.9, 3], ['cray', -.6, -2.7, 1.2]]; for (const [k, x, z, yaw] of spots) { const b = this.spawn(k, null, x, z); b.yaw = yaw; b.state = 'idle'; } }
  next() {
    this.wave++; const n = this.wave; let w = WAVES[n];
    if (!w) { if (!this.endless) return this.finish(true); const k = n - WAVES.length + 1; const pool = ['lady', 'blaps', 'fly', 'rhino', 'hornet', 'crab']; w = { name: `Leftovers ${k}`, tip: 'Hold out as long as you can', holes: 4, list: Array.from({ length: 4 }, () => { const kind = pool[Math.floor(rnd(pool.length))], big = STATS[kind].hp > 1; return [kind, Math.round((big ? 3 : 10) * (1 + k * .22)), rnd(4), (big ? 3 : .85) / (1 + k * .08), big ? 1 : 3]; }) }; if (k % 3 === 0) { w.boss = true; w.list.push(['cray', 1, 2, 1]); } }
    const clean = this.lost() === this.lostAt; this.cur = w; this.waveT = -1.9; this.lostAt = this.lost();
    const back = clean && this.items.find((i) => i.state === 'lost' && i.kind !== 'cake'); if (n > 0 && back) { back.state = 'drop'; back.v.set(0, 0, 0); back.g.visible = true; back.g.position.copy(back.home).setY(4); back.g.scale.setScalar(1); this.lostAt--; this.hooks.items(); this.hooks.say(back.home, 'One back', 'good'); }
    for (const h of this.table.holes) this.table.close(h);
    this.queue = []; for (const [kind, count, at, gap, pack = 1] of w.list) { let flock; for (let i = 0; i < count; i++) { if (i % pack === 0) flock = {}; this.queue.push({ kind, flock, at: at + (i - i % pack) * gap + (i % pack) * .3 + rnd(.12) }); } } this.queue.sort((a, b) => a.at - b.at);
    this.pending = w.holes; this.holeT = .7; this.hooks.wave(w, n); play('good', { gain: .8 });
  }
  openHole(big) {
    const near = this.eye.clone().setY(0).normalize(); let best = null, bs = -1e9;
    for (let i = 0; i < 26; i++) { const a = rnd(TAU), r = rnd(3.5, 2.7), x = Math.cos(a) * r, z = Math.sin(a) * r; let s = rnd(.8); for (const h of this.table.holes) s -= Math.max(0, 2.6 - Math.hypot(h.x - x, h.z - z)) * 3; for (const b of this.blocks) s -= Math.max(0, b.r + 1 - Math.hypot(b.x - x, b.z - z)) * 8; s -= Math.max(0, near.x * x + near.z * z - 2.3) * 1.5; if (this.hooks.seen && !this.hooks.seen(x, z)) s -= 20; if (s > bs) { bs = s; best = [x, z]; } }
    const h = this.table.open(best[0], best[1], big ? 1.05 : rnd(.62, .52)); h.big = big; const p = new V3(h.x, 0, h.z);
    this.fx.dust(p, 14, { size: .9, up: 1.6, spread: 2.2, life: 1.1 }); this.fx.crumbs(p, 22, [0x5a3d25, 0x3b2617, 0x8a6a48], { size: .05, up: 5, spread: 2.6 }); this.fx.shake = Math.max(this.fx.shake, big ? 1 : .45); play('crack', { rate: big ? .5 : .75, gain: 1.2 }); play('slam', { rate: big ? .6 : .9, gain: .8 }); this.hooks.buzz?.(big ? 60 : 25); return h;
  }
  spawn(kind, hole, x = 0, z = 0) {
    const m = makeBug(this.lib, kind), s = STATS[kind], g = new THREE.Group(); g.add(m.body); const b = { kind, s, g, U: m.U, size: m.size, h: m.size.y, hp: s.hp, max: s.hp, r: s.r, hole, pos: new V3(hole ? hole.x : x, 0, hole ? hole.z : z), vel: new V3(), yaw: Math.atan2(-(hole?.x ?? x), -(hole?.z ?? z)), state: 'walk', t: 0, flash: 0, q: new THREE.Quaternion(), w: new V3(), item: null, seed: rnd(99), hitBy: 0, alt: 0, pitch: 0 };
    if (hole) b.pos.y = -.9; if (s.wings) { b.fan = this.fans(m.size, kind); g.add(b.fan); if (hole) b.state = 'fly'; }
    b.dim = this.dim(m.size.x * 1.15, m.size.z * 1.15); this.root.add(g, b.dim); this.bugs.push(b); this.pose(b, 0); return b;
  }
  fans(size, kind) {
    this.fanT ||= (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(235,235,225,.55)'); g.addColorStop(1, 'rgba(235,235,225,.12)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 26); x.bezierCurveTo(40, -8, 126, 0, 127, 26); x.bezierCurveTo(128, 60, 50, 66, 0, 36); x.fill(); return new THREE.CanvasTexture(c); })();
    const g = new THREE.Group(), L = size.z * (kind === 'hornet' ? .85 : .95); for (const s of [1, -1]) { const pv = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(L, L * .5).rotateX(-Math.PI / 2).translate(L / 2, 0, 0), new THREE.MeshBasicMaterial({ map: this.fanT, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .7 })); m.scale.x = s; pv.add(m); pv.userData.s = s; pv.position.set(s * size.x * .08, size.y * .28, size.z * .12); g.add(pv); } g.visible = false; return g;
  }
  lost() { return this.items.filter((i) => i.state === 'lost').length; }
  alive() { return this.bugs.filter((b) => b.state !== 'ko').length; }

  // ---------------------------------------------------------------- what the bugs want
  target(b) {
    const small = b.s.wings, cakeOnly = b.kind === 'cray'; let best = null, bd = 1e9;
    const any = this.items.some((i) => i.kind !== 'cake' && i.state !== 'lost');
    for (const it of this.items) { if (it.by || (it.state !== 'home' && it.state !== 'loose')) continue; if (cakeOnly ? it.kind !== 'cake' : it.kind === 'cake' && any) continue; const n = this.bugs.filter((o) => o !== b && o.want === it).length, d = it.g.position.distanceTo(b.pos) + n * 1.4 + (small && it.r > .4 ? 1.5 : 0); if (d < bd) { bd = d; best = it; } }
    return best;
  }
  steer(b, tx, tz, speed, dt) {
    let dx = tx - b.pos.x, dz = tz - b.pos.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    for (const o of this.bugs) if (o !== b && (o.state === 'walk' || o.state === 'grab')) { const x = b.pos.x - o.pos.x, z = b.pos.z - o.pos.z, d = Math.hypot(x, z) || .01, R = (b.r + o.r) * 1.05; if (d < R) { dx += x / d * (1 - d / R) * 1.8; dz += z / d * (1 - d / R) * 1.8; } }
    for (const o of this.blocks) { const x = b.pos.x - o.x, z = b.pos.z - o.z, d = Math.hypot(x, z) || .01, R = o.r + b.r + .3; if (d < R) { const k = (1 - d / R) * 3.2, side = Math.sign(x * dz - z * dx) || 1; dx += x / d * k - z / d * side * k * .6; dz += z / d * k + x / d * side * k * .6; } }
    if (b.pos.y > -.2 && b.kind !== 'cray' && b.want?.kind !== 'cake') { const d = Math.hypot(b.pos.x, b.pos.z), R = 1.1 + b.r; if (d < R) { dx += b.pos.x / d * (R - d) * 3; dz += b.pos.z / d * (R - d) * 3; } }
    dx += Math.sin(this.time * 1.7 + b.seed) * .22; dz += Math.cos(this.time * 1.3 + b.seed * 2) * .22;
    const want = Math.atan2(dx, dz), hurry = .7 + .5 * Math.abs(Math.sin(this.time * .9 + b.seed)); b.yaw = turnTo(b.yaw, want, dt * (b.kind === 'cray' ? 1.4 : 5));
    const k = speed * hurry; b.pos.x += Math.sin(b.yaw) * k * dt; b.pos.z += Math.cos(b.yaw) * k * dt; b.U.uStep.value += dt * k * 13 / Math.sqrt(b.size.z); return l;
  }
  think(b, dt) {
    b.t += dt; const mul = 1 + Math.max(0, this.wave - WAVES.length) * .06;
    if (b.state === 'idle') { b.U.uStep.value += dt * 3; b.U.uKick.value = .25 + .25 * Math.sin(this.time + b.seed); if (b.s.wings) b.alt = 0; b.yaw += Math.sin(this.time * .7 + b.seed) * dt * .15; b.pos.y = b.h / 2; return; }
    if (b.state === 'walk') {
      b.U.uKick.value = 1;
      if (b.item) {
        const h = b.hole && b.hole.to ? b.hole : this.table.holes.find((o) => o.to) || b.hole, l = this.steer(b, h?.x ?? 4, h?.z ?? 4, b.s.speed * mul * (b.kind === 'cray' ? .62 : .88), dt); b.hole = h;
        if (l < (h?.r || .5) * .45) { this.steal(b); return; }
      } else {
        if (!b.want || b.want.by || !['home', 'loose'].includes(b.want.state)) b.want = this.target(b);
        const it = b.want; if (!it) { const h = b.hole; if (h && this.steer(b, h.x, h.z, b.s.speed, dt) < .25 && b.kind !== 'cray') this.remove(b); } // nothing left to take, so it goes home. The crayfish waits for the cake
        else { const p = it.g.position, l = this.steer(b, p.x, p.z, b.s.speed * mul, dt); if (l < it.r + b.size.z * .42 && !it.by) { b.state = 'grab'; b.t = 0; it.by = b; } }
      }
      const g = this.table.height(b.pos.x, b.pos.z); const y = g + b.h / 2, f = this.table.height(b.pos.x + Math.sin(b.yaw) * .2, b.pos.z + Math.cos(b.yaw) * .2); b.pitch += (clamp(-(f - g) * 3.4, -.9, .9) - b.pitch) * Math.min(1, dt * 9); b.pos.y += (y - b.pos.y) * Math.min(1, dt * 14);
    } else if (b.state === 'grab') {
      const it = b.want, need = b.kind === 'cray' ? 2.6 : b.s.mass > 1 ? .8 : 1.05; if (!it || it.by !== b) { b.state = 'walk'; return; } b.yaw = turnTo(b.yaw, Math.atan2(it.g.position.x - b.pos.x, it.g.position.z - b.pos.z), dt * 6); b.U.uStep.value += dt * 16; b.U.uKick.value = .5;
      it.g.position.x += Math.sin(this.time * 40) * .004; it.g.rotation.z = Math.sin(this.time * 34) * .03; if (Math.random() < dt * 5) this.fx.crumbs(it.g.position, 1, [0xd9a35c, 0x8b5a2b], { up: 1.6, spread: 1 });
      if (b.t > need) { b.item = it; it.state = 'carried'; b.state = 'walk'; it.g.rotation.z = 0; play('bad', { gain: .5 }); this.hooks.items(); }
    } else if (b.state === 'fly') this.wing(b, dt);
    else if (b.state === 'air') {
      b.vel.y -= 13 * dt; b.pos.addScaledVector(b.vel, dt); const sp = b.w.length(); if (sp > .01) b.q.premultiply(new THREE.Quaternion().setFromAxisAngle(b.w.clone().divideScalar(sp), sp * dt));
      b.U.uStep.value += dt * 30; const far = Math.hypot(b.pos.x, b.pos.z), fl = b.r * .55; for (const h of this.table.holes) if (b.pos.y < fl && Math.hypot(b.pos.x - h.x, b.pos.z - h.z) < h.r * h.k * .8) { if (b.pos.y < -1.2) { this.kill(b, 'Hole in one', 2); return; } b.vel.x *= .92; b.vel.z *= .92; return; }
      for (const o of this.blocks) { const x = b.pos.x - o.x, z = b.pos.z - o.z, d = Math.hypot(x, z), R = o.r + b.r * .5; if (d < R && b.pos.y < o.h) { const nx = x / d, nz = z / d, dot = b.vel.x * nx + b.vel.z * nz; if (dot < 0) { b.vel.x -= 1.7 * dot * nx; b.vel.z -= 1.7 * dot * nz; play('clink', { gain: .7 }); } } }
      if (far > 7) { this.kill(b, 'Off the table', 2, true); return; }
      if (b.pos.y < fl) { b.pos.y = fl; if (b.vel.y < -1) { play('hit', { gain: clamp(-b.vel.y * .12, .1, .7), rate: 1.2 / Math.sqrt(b.s.mass) }); this.fx.dust(b.pos, 3, { size: .3 }); } b.vel.y *= -.38; b.vel.x *= .72; b.vel.z *= .72; b.w.multiplyScalar(.7); }
      if (b.vel.lengthSq() > 5) for (const o of this.bugs) { if (o === b || o.state === 'ko' || o.state === 'air' && o.t < .15 || o.hitBy === b.seed + b.throw) continue; const R = (b.r + o.r) * 1.2; if (o.pos.distanceToSquared(b.pos) < R * R) this.bowl(b, o); }
      if (b.pos.y <= fl + .01 && b.vel.lengthSq() < .25) { if (b.hp <= 0) this.kill(b); else { b.state = 'down'; b.t = 0; } }
    } else if (b.state === 'down') { b.U.uStep.value += dt * 24; if (b.t > (b.kind === 'rhino' || b.kind === 'crab' ? 1.1 : .6)) { b.state = b.s.wings ? 'fly' : 'walk'; b.want = null; b.upright = 0; const f = new V3(0, 0, 1).applyQuaternion(b.q); b.yaw = Math.atan2(f.x, f.z); } }
    else if (b.state === 'ko') { b.U.uStep.value += dt * 20 * Math.max(0, 1 - b.t); if (b.t > 1.3) { this.fx.dust(b.pos, 5, { size: .45, up: .5 }); this.remove(b); } }
  }
  wing(b, dt) {
    b.U.uKick.value = .5; b.U.uStep.value += dt * 8; const p = b.pos; let to = new V3(), sp = b.s.speed;
    if (b.kind === 'hornet') {
      if (b.t < 4.4) { const a = b.seed + this.time * 1.15; to.set(Math.cos(a) * 2.5, 1.7 + Math.sin(this.time * 2 + b.seed) * .4, Math.sin(a) * 2.5); }
      else { to.copy(this.eye); sp = 1.6 + (b.t - 4.4) * 2.4; if (!b.warn) { b.warn = true; this.hooks.warn(b); } if (p.distanceTo(this.eye) < 1.3) { this.hooks.sting(); play('bad', { rate: .7, gain: 1.2 }); this.combo = 0; b.t = -2; b.warn = false; b.vel.set(0, 0, 0); p.addScaledVector(p.clone().sub(this.eye).normalize(), 1.4); } }
    } else if (b.item) { to.set(p.x * 3, 3.2, p.z * 3); sp *= .62; if (Math.hypot(p.x, p.z) > 5.2) { this.steal(b); return; } }
    else { if (!b.want || b.want.by || !['home', 'loose'].includes(b.want.state)) b.want = this.target(b); const it = b.want; if (!it || b.t < 1.6) to.set(Math.cos(this.time + b.seed) * 2.4, 1.7, Math.sin(this.time * 1.2 + b.seed) * 2.4); else { to.copy(it.g.position); to.y += it.h / 2 + b.h * .45; if (Math.hypot(to.x - p.x, to.z - p.z) > .5) to.y += .9; if (p.distanceTo(to) < .16) { it.by = b; b.land = (b.land || 0) + dt; b.U.uStep.value += dt * 10; if (b.land > 1.2) { b.item = it; it.state = 'carried'; b.land = 0; play('bad', { gain: .5 }); this.hooks.items(); } } } }
    const d = to.sub(p), l = d.length() || 1; d.multiplyScalar(Math.min(sp, l * 3) / l); d.x += Math.sin(this.time * 5 + b.seed) * .35; d.y += Math.sin(this.time * 7 + b.seed * 3) * .3; d.z += Math.cos(this.time * 4.4 + b.seed) * .35; if (b.land > 0) d.multiplyScalar(.15);
    b.vel.lerp(d, Math.min(1, dt * 4.5)); p.addScaledVector(b.vel, dt); if (!b.hole || p.distanceTo(new V3(b.hole.x, 0, b.hole.z)) > b.hole.r) p.y = Math.max(p.y, b.h * .5); if (Math.hypot(b.vel.x, b.vel.z) > .15) b.yaw = turnTo(b.yaw, Math.atan2(b.vel.x, b.vel.z), dt * 6); b.pitch += ((b.warn ? -Math.atan2(this.eye.y - p.y, Math.hypot(this.eye.x - p.x, this.eye.z - p.z)) + .25 : clamp(Math.hypot(b.vel.x, b.vel.z) * .14, 0, .4)) - b.pitch) * Math.min(1, dt * 5);
  }

  // ---------------------------------------------------------------- what you do to them
  /** dir: unit vector on the table (or in the air), power 0..1. */
  flick(b, dir, power, how = 'flick') {
    if (b.state === 'ko' || (b.state === 'air' && b.t < .12) || this.state !== 'play') return false;
    const p = b.pos; if (b.pos.y < -.35) return false; const poke = how === 'poke';
    if (b.kind === 'crab' && how !== 'slam' && b.state === 'walk') { const y = b.yaw + this.side(b), f = Math.sin(y) * dir.x + Math.cos(y) * dir.z; if (f < -.5) { play('clink', { gain: 1.3 }); this.fx.flash(p, 1); this.hooks.say(p, 'Blocked', 'block'); b.pos.addScaledVector(dir, .25); b.flash = .5; return true; } }
    const dmg = how === 'slam' ? (b.kind === 'cray' ? 2 : 1) : b.kind === 'cray' ? (poke ? .25 : .5) : poke ? .75 : 1; b.hp -= dmg; if (b.hp < .3) b.hp = 0; b.flash = 1; this.drop(b, dir);
    this.fx.flash(p, .9 + power * .8); this.hooks.buzz?.(12); play(poke ? 'poke' : 'hit', { gain: .9, rate: 1.15 / b.s.mass ** .22 }); this.fx.crumbs(p, 5, [b.s.juice, 0x2b1d12], { size: .03 });
    if (b.kind === 'cray') { b.pos.addScaledVector(dir, how === 'slam' ? .3 : .1); if (b.hp <= 0) this.bossDown(b, dir); else this.hooks.boss(b); return true; }
    if (how === 'flick' && dir.y <= 0) dir = this.line(b, dir); const v = (4.2 + power * 7.5) / b.s.mass ** .4 * (poke ? .45 : 1); this.launch(b, dir, how === 'slam' ? .8 : v, how === 'slam' ? rnd(6.4, 5) : 2.2 + power * 2.2 + (dir.y > 0 ? dir.y * v * .5 : 0)); return true;
  }
  /** a small kindness: a flick that nearly lines up with another bug goes to it */
  line(b, dir) { let best = null, bs = .93; for (const o of this.bugs) { if (o === b || o.state === 'ko' || o.state === 'air' || o.pos.y > .9 || o.pos.y < -.2) continue; const d = o.pos.clone().sub(b.pos).setY(0), l = d.length(); if (l > 4.5 || l < .05) continue; const c = d.divideScalar(l).dot(dir) + (o.kind === 'cray' ? .06 : 0); if (c > bs) { bs = c; best = d; } } return best ? best.lerp(dir, .15).normalize() : dir; }
  launch(b, dir, v, up) { if (b.state !== 'air') b.q.setFromEuler(new THREE.Euler(b.pitch, b.yaw, 0, 'YXZ')); b.state = 'air'; b.t = 0; b.throw = rnd(1e6); b.chain = 0; b.land = 0; b.vel.set(dir.x * v, up, dir.z * v); b.w.set(dir.z, rnd(.5, -.5), -dir.x).multiplyScalar(6 + v * 1.1); b.pos.y = Math.max(b.pos.y, b.r * .6); }
  bowl(a, o) {
    o.hitBy = a.seed + a.throw; a.chain++; const d = o.pos.clone().sub(a.pos).setY(0).normalize(), v = a.vel.length(); this.fx.flash(o.pos, 1.1); play('hit', { gain: 1, rate: .85 }); o.flash = 1; this.drop(o, d);
    if (o.kind === 'cray') { o.hp -= 1.5 * Math.max(1, a.s.mass * .8); this.hooks.say(o.pos, 'Crack', 'hot'); play('crack', { gain: 1.3 }); this.fx.crumbs(o.pos, 12, [0x9a5a34, 0xe0a078], { size: .05 }); this.fx.shake = .4; a.vel.x *= -.4; a.vel.z *= -.4; a.vel.y = 3; if (o.hp <= 0) this.bossDown(o, d); else this.hooks.boss(o); return; }
    o.hp -= 1; this.strikes++; this.add(10 * a.chain, o.pos, a.chain > 1 ? `Strike x${a.chain}` : 'Strike', 'hot'); this.launch(o, d, v * .75 * Math.min(1.2, (a.s.mass / o.s.mass) ** .5), 2.6); o.hitBy = a.seed + a.throw; a.hitBy = o.seed + o.throw; a.vel.multiplyScalar(.7);
  }
  slam() {
    if (this.meter < 1 || this.state !== 'play') return false; this.meter = 0; this.fx.shake = 1.5; this.fx.ring({ x: 0, z: 0 }, 5, 0xfff3d0, .7, .9); this.fx.ring({ x: 0, z: 0 }, 3.6, 0xffffff, .5, .5); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; this.fx.dust({ x: Math.cos(a) * 1.8, y: 0, z: Math.sin(a) * 1.8 }, 2, { size: .7, up: .9 }); }
    play('slam', { gain: 1.6, rate: .5 }); play('slam', { gain: 1.3, rate: .7, wait: .03 }); play('crack', { gain: .8, rate: .5 }); this.hooks.buzz?.([40, 30, 80]);
    for (const it of this.items) if (it.state === 'home') { it.state = 'drop'; it.v.set(0, rnd(3.2, 2), 0); }
    for (const b of [...this.bugs]) if (b.state !== 'ko') { const d = b.pos.clone().setY(0); const l = d.length() || 1; this.flick(b, d.divideScalar(l), .2, 'slam'); } return true;
  }
  drop(b, dir) { const it = b.item || (b.want?.by === b ? b.want : null); if (!it) return; it.by = null; it.g.rotation.z = 0; if (it.state === 'carried') { it.state = 'loose'; it.t = 0; it.v.set((dir?.x || 0) * 1.4, 3, (dir?.z || 0) * 1.4); this.add(5, it.g.position, 'Saved', 'good'); this.hooks.items(); } b.item = null; b.want = null; }
  steal(b) { const it = b.item; b.item = null; it.by = null; it.state = 'lost'; it.g.visible = false; this.combo = 0; this.remove(b); play('bad', { gain: 1.2, rate: .8 }); this.hooks.items(it); if (it.kind === 'cake' || this.items.every((i) => i.kind === 'cake' || i.state === 'lost')) this.finish(false, it.kind === 'cake'); }
  add(n, p, text, cls = '') { const pts = Math.round(n * (1 + this.combo * .1)); this.score += pts; this.hooks.say(p, `${text ? text + ' ' : ''}+${pts}`, cls); }
  kill(b, text = '', mult = 1, away = false) {
    if (b.state === 'ko') return; this.kos++; this.combo++; this.comboT = 2.6; this.best = Math.max(this.best, this.combo); this.meter = Math.min(1, this.meter + (.05 + b.s.mass * .035)); if (this.meter >= 1 && !this.full) { this.full = true; this.hooks.ready(); } if (this.meter < 1) this.full = false;
    this.add(b.s.pts * mult, b.pos, text, mult > 1 ? 'hot' : ''); if (away || text) { play('pop', { gain: .9 }); this.remove(b); return; }
    b.state = 'ko'; b.t = 0; b.vel.set(0, 0, 0); play('splat', { gain: .8, rate: 1 / b.s.mass ** .2 }); this.fx.stain(b.pos, b.r * 2.4, b.s.juice); b.q.setFromEuler(new THREE.Euler(Math.PI + rnd(.25, -.25), b.yaw, 0, 'YXZ'));
  }
  bossDown(b, dir) { this.drop(b, dir); this.hooks.boss(null); this.boss = null; this.slow = 1.6; this.fx.shake = 1.6; this.kos++; this.combo++; this.add(b.s.pts, b.pos, 'Crayfish down', 'hot'); b.state = 'ko'; b.t = -2.2; b.q.setFromEuler(new THREE.Euler(Math.PI, b.yaw, 0, 'YXZ')); b.pos.y = b.h * .5; this.fx.ring(b.pos, 4, 0xffe08a, .9); this.fx.dust(b.pos, 22, { size: 1, spread: 3, up: 1.4 }); play('slam', { gain: 1.6, rate: .5 }); this.fx.stain(b.pos, 2.2, b.s.juice); }
  remove(b) { this.drop(b); this.root.remove(b.g, b.dim); b.dim.material.dispose(); const i = this.bugs.indexOf(b); if (i >= 0) this.bugs.splice(i, 1); b.gone = true; b.g.traverse((o) => { if (o.isMesh) o.material.dispose(); }); }
  finish(won, cake) { if (this.state !== 'play') return; this.state = 'over'; if (won) for (const h of this.table.holes) this.table.close(h); play(won ? 'good' : 'bad', { gain: 1.2, rate: won ? 1.2 : .6 }); this.hooks.over({ won, cake, score: this.score, best: this.best, kos: this.kos, strikes: this.strikes, left: this.items.length - this.lost(), wave: this.wave }); }

  /** crabs walk sideways: how far the shell is turned from where it is going */
  side(b) { return b.kind === 'crab' && b.state === 'walk' ? Math.PI / 2 * (b.seed > 50 ? 1 : -1) * .8 : 0; }
  pose(b, dt) {
    const g = b.g; g.position.copy(b.pos); if (b.state === 'air' || b.state === 'down' || b.state === 'ko') g.quaternion.copy(b.q); else { const e = new THREE.Quaternion().setFromEuler(new THREE.Euler(b.pitch, b.yaw + this.side(b), Math.sin(b.U.uStep.value * .5) * .025, 'YXZ')); g.quaternion.slerp(e, dt ? Math.min(1, dt * 11) : 1); }
    if (b.state === 'walk') g.position.y += Math.abs(Math.sin(b.U.uStep.value)) * .012 * b.size.z; if (b.state === 'ko') g.position.y = b.h * .5;
    b.flash = Math.max(0, b.flash - dt * 7); b.U.uFlash.value = b.flash * .75; if (b.state === 'ko' && b.t > 1.05) g.scale.setScalar(Math.max(.01, 1 - (b.t - 1.05) * 4));
    this.ground(b.dim, b.pos, b.h, b.yaw + this.side(b), b.state !== 'ko' || b.t < 1.05);
    if (b.fan) { b.fan.visible = b.state === 'fly' && !(b.land > .05); for (const w of b.fan.children) w.rotation.z = w.userData.s * (.25 + Math.sin(this.time * 95 + b.seed) * .75); }
  }
  update(real) {
    this.slow = Math.max(0, this.slow - real); const dt = real * (this.slow > 0 ? .3 : 1); this.time += dt; if (this.combo && (this.comboT -= dt) < 0) { this.combo = 0; }
    if (this.state === 'play') {
      this.waveT += dt; if (this.pending && (this.holeT -= dt) < 0) { this.openHole(this.cur.boss && this.pending === this.cur.holes); this.pending--; this.holeT = this.cur.holes > 2 ? 1.1 : 1.6; }
      while (this.queue.length && this.queue[0].at < this.waveT) { const open = this.table.holes.filter((h) => h.to && h.k > .5); if (!open.length) break; const q = this.queue.shift(), h = q.kind === 'cray' ? open.find((o) => o.big) || open[0] : open.includes(q.flock.hole) ? q.flock.hole : (q.flock.hole = open[Math.floor(rnd(open.length))]); const b = this.spawn(q.kind, h); this.fx.dust(new V3(h.x, .05, h.z), 3, { size: .5, color: 0x7a5c40, alpha: .45 }); if (q.kind === 'cray') { this.boss = b; this.hooks.boss(b); this.fx.shake = 1; } }
      if (!this.queue.length && !this.pending && !this.alive()) { if ((this.rest = (this.rest || 0) + dt) > 1.1) { this.rest = 0; if (this.lost() === this.lostAt) this.score += 100; this.next(); } } else this.rest = 0;
    }
    if (this.state !== 'over' || this.slow > 0 || true) for (const b of [...this.bugs]) { if (b.gone) continue; this.think(b, dt); if (!b.gone) this.pose(b, dt); }
    for (const it of this.items) {
      const p = it.g.position; it.t += dt; this.ground(it.dim, p, it.h, it.g.rotation.y, it.kind !== 'cake' && it.state !== 'lost');
      if (it.state === 'carried' && it.by) { const b = it.by, f = b.s.wings ? new V3(0, -b.h * .35 - it.h * .4, 0) : new V3(0, b.h * .42 + it.h * .42, b.kind === 'cray' ? .95 : 0).applyQuaternion(b.g.quaternion); p.lerp(f.add(b.pos), Math.min(1, dt * 16)); }
      else if (it.state === 'loose' || it.state === 'drop') { it.v.y -= 13 * dt; p.addScaledVector(it.v, dt); const fl = it.state === 'drop' ? it.home.y : it.h / 2; if (p.y < fl) { p.y = fl; if (it.v.y < -.8) play('poke', { gain: .4, rate: .8 }); it.v.y *= -.35; it.v.x *= .6; it.v.z *= .6; if (it.state === 'drop' && Math.abs(it.v.y) < .4) { it.state = 'home'; p.copy(it.home); } } if (it.state === 'loose' && it.t > 2.4 && !it.by) { it.state = 'return'; it.t = 0; it.from = p.clone(); } }
      else if (it.state === 'return') { const k = Math.min(1, it.t / .6); p.lerpVectors(it.from, it.home, k); p.y += Math.sin(k * Math.PI) * .9; if (k >= 1) { it.state = 'home'; play('pop', { gain: .5 }); this.fx.dust({ x: p.x, y: 0, z: p.z }, 3, { size: .3 }); } }
    }
    this.table.update(dt); this.fx.update(dt);
  }
}
