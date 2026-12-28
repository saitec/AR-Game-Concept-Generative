import * as THREE from 'three';
import { loadAll, makeStill } from './assets.js';
import { Table } from './table.js';
import { Fx } from './fx.js';
import { Game, WAVES } from './game.js';
import { wake, play, sound } from './audio.js';
import * as AR from './ar.js';

const $ = (id) => document.getElementById(id), body = document.body, V3 = THREE.Vector3, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const canvas = $('view'), q = new URLSearchParams(location.search), show = (s) => { body.dataset.state = s; };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- stage
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { $('bootMsg').textContent = 'This browser cannot draw 3D. Try Safari or Chrome.'; throw new Error('no webgl'); }
renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, 1, .05, 200), root = new THREE.Group(); scene.add(root);
const sun = new THREE.DirectionalLight(0xfff0da, 2.5); sun.position.set(-4.5, 8, -3.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .012; sun.shadow.radius = 3; root.add(sun, sun.target);
const table = new Table(root), fx = new Fx(root), desk = new THREE.Group(); root.add(desk); table.shade.visible = false;
let ratio = Math.min(devicePixelRatio, 2), mode = 'desk', game, room, backdrop = null, ar = null, things = null, sheets = [], paused = false, last = 0, slowFrames = 0;
const look = { yaw: 0, pitch: .72, zoom: 1, tyaw: 0, tpitch: .72 }, photo = { pitch: .75, dist: 11, spin: 0 };

function size() {
  if (mode === 'ar') { const w = innerWidth * ratio | 0, h = innerHeight * ratio | 0; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; renderer.setViewport(0, 0, w / ratio, h / ratio); } renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); return; }
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 50 : 40; cam.updateProjectionMatrix(); if (backdrop) fitPhoto();
}
addEventListener('resize', size);

function placeCam(dt) {
  if (mode === 'ar') return;
  if (mode === 'photo') { const D = photo.dist; cam.position.set(0, Math.sin(photo.pitch) * D, Math.cos(photo.pitch) * D); cam.lookAt(0, 0, 0); root.rotation.y = photo.spin; return; }
  const k = still ? 1 : 1 - Math.exp(-dt * 6); look.yaw += (look.tyaw - look.yaw) * k; look.pitch += (look.tpitch - look.pitch) * k;
  const title = body.dataset.state === 'title', D = Math.max(cam.aspect > 1 ? 9.6 : 0, 2.75 / (Math.tan(cam.fov * Math.PI / 360) * cam.aspect)) * (title ? .8 : 1) * look.zoom, sway = title && !still ? Math.sin(performance.now() / 4200) * .16 : 0, p = title ? .4 : Math.min(1.4, look.pitch + (cam.aspect < 1 ? .2 : 0)), y = look.yaw + sway;
  cam.position.set(Math.sin(y) * Math.cos(p) * D, Math.sin(p) * D, Math.cos(y) * Math.cos(p) * D); cam.lookAt(0, title ? (cam.aspect < 1 ? .1 : .5) : 0, cam.aspect < 1 ? (title ? .5 : -.2) : .15);
  if (title && cam.aspect > 1.2) cam.setViewOffset(innerWidth, innerHeight, -innerWidth * .17, 0, innerWidth, innerHeight); else cam.clearViewOffset();
}

// ---------------------------------------------------------------- the ready-made table
const ROOM = +(q.get('room') ?? 1.2);
async function buildDesk() {
  const L = new THREE.TextureLoader(), u = (n) => new URL(`../assets/tex/${n}`, import.meta.url).href, [r, c, n, v] = await Promise.all(['room.jpg', 'cloth.jpg', 'cloth_n.jpg', 'view.jpg'].map((f) => L.loadAsync(u(f))));
  r.mapping = THREE.EquirectangularReflectionMapping; r.colorSpace = THREE.SRGBColorSpace; scene.environmentRotation.y = 2.5; scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(r).texture; scene.environmentIntensity = 1.15;
  // the room beyond the table, out of focus and tipped up so its windows show over the far edge
  v.colorSpace = THREE.SRGBColorSpace; v.wrapS = THREE.RepeatWrapping; const dome = new THREE.SphereGeometry(60, 48, 32), uv = dome.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, clamp(uv.getY(i) + .15, 0, 1)); room = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ map: v, side: THREE.BackSide, depthWrite: false, toneMapped: false })); room.renderOrder = -20; room.rotation.y = ROOM; desk.add(room);
  for (const t of [c, n]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5.2, 4.2); t.anisotropy = 8; } c.colorSpace = THREE.SRGBColorSpace;
  const W = 19, H = 15, g = new THREE.PlaneGeometry(W, H, 120, 96).rotateX(-Math.PI / 2), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), ex = Math.max(0, Math.abs(x) - 7.2), ez = Math.max(0, Math.abs(z) - 5.4), e = Math.hypot(ex, ez); if (e > 0) { const f = Math.min(1, e / .35); P.setX(i, Math.sign(x) * (Math.abs(x) - ex * f * .82)); P.setZ(i, Math.sign(z) * (Math.abs(z) - ez * f * .82)); P.setY(i, -e * f - Math.sin((x + z) * 2.6) * .1 * f); } }
  g.computeVertexNormals(); const cloth = new THREE.Mesh(g, table.cut(new THREE.MeshStandardMaterial({ map: c, normalMap: n, roughness: .92, envMapIntensity: .75 }), true)); cloth.receiveShadow = true; desk.add(cloth);
}
/** real cups and a teapot to walk around, on the ready-made table only */
function dressDesk(lib) {
  const tea = lib.prop.tea.list, by = (i) => tea[i]; if (!tea.length) return; const put = (names, x, z, ry, y = 0, k = 1) => { const g = new THREE.Group(), box = new THREE.Box3(); for (const p of tea.filter((t) => names.some((n) => t.name.endsWith(n)))) { const m = new THREE.Mesh(p.g, p.m); m.castShadow = m.receiveShadow = true; g.add(m); p.g.computeBoundingBox(); box.union(p.g.boundingBox); } if (box.isEmpty()) return; const c = box.getCenter(new V3()); for (const m of g.children) m.position.set(-c.x, -box.min.y, -c.z); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(k); desk.add(g); const s = box.getSize(new V3()).multiplyScalar(k); if (s.y > .5) desk.userData.blocks.push({ x, z, r: Math.max(s.x, s.z) * .45, h: s.y }); };
  desk.userData.blocks = []; put(['teapot_01', 'teapot_01_lid'], 4.7, -2.7, 2.2); put(['saucer_circular_03'], -4.5, -3.1, .6); put(['cup_small_01'], -4.5, -3.1, .6, .09); put(['sugar_cup_01', 'sugar_cup_01_lid'], 3.2, -4, 1);
}

// ---------------------------------------------------------------- words on the screen
const pops = $('pops'), P3 = new V3();
const toScreen = (p) => { P3.copy(p); root.localToWorld(P3).project(cam); return { x: (P3.x * .5 + .5) * innerWidth, y: (-P3.y * .5 + .5) * innerHeight, z: P3.z }; };
function say(p, text, cls = '') { if (pops.childElementCount > 14) pops.firstChild.remove(); const s = toScreen(p), e = document.createElement('b'); e.textContent = text; e.className = cls; e.style.left = clamp(s.x, 74, innerWidth - 74) + 'px'; e.style.top = clamp(s.y - 24, 90, innerHeight - 60) + 'px'; pops.append(e); setTimeout(() => e.remove(), 900); }
let bannerT = 0; function banner(big, small, tone = '') { const b = $('banner'); b.className = ''; void b.offsetWidth; $('bBig').textContent = big; $('bSmall').textContent = small; b.className = 'on ' + tone; clearTimeout(bannerT); bannerT = setTimeout(() => { b.className = tone; }, 2300); }
const hooks = {
  say, buzz: (v) => { try { navigator.vibrate?.(v); } catch { /* not allowed */ } },
  wave: (w, n) => { banner(w.name, w.tip, w.boss ? 'boss' : ''); $('wave').textContent = n < WAVES.length ? `Wave ${n + 1} of ${WAVES.length}` : `Wave ${n + 1}`; },
  items: () => { for (const it of game.items) { const e = $('lunch').children[it.i]; if (e) e.className = it.state === 'lost' ? 'lost' : it.state === 'carried' ? 'risk' : ''; } },
  boss: (b) => { $('boss').hidden = !b; if (b) $('bossBar').style.transform = `scaleX(${clamp(b.hp / b.max, 0, 1)})`; },
  ready: () => { banner('Slam ready', 'Bang the table', 'slam'); play('good', { rate: 1.4 }); }, warn: () => banner('Incoming', 'Swat the hornet', 'boss'),
  sting: () => { const s = $('sting'); s.className = ''; void s.offsetWidth; s.className = 'on'; hooks.buzz([60, 40, 120]); fx.shake = 1.4; },
  seen: (x, z) => { if (mode === 'ar') return true; const s = toScreen(new V3(x, 0, z)), m = Math.min(innerWidth, innerHeight) * .09; return s.x > m && s.x < innerWidth - m && s.y > 100 && s.y < innerHeight - m * 1.4; },
  over: (r) => setTimeout(() => {
    $('oTitle').textContent = r.won ? 'Lunch is safe' : r.cake ? 'They took the cake' : 'They ate your lunch'; $('oSub').textContent = r.won ? (r.left === 8 ? 'Not a crumb missing.' : `You kept ${r.left} of 8 things on the table.`) : `You lasted ${r.wave + 1} ${r.wave ? 'waves' : 'wave'}.`;
    $('oScore').textContent = r.score.toLocaleString(); let top = 0; try { top = +localStorage.getItem('omt-best') || 0; if (r.score > top) localStorage.setItem('omt-best', r.score); } catch { /* private window */ }
    $('oBest').textContent = r.score > top ? 'Your best yet' : `Best ${top.toLocaleString()}`; $('oK').textContent = r.kos; $('oS').textContent = r.strikes; $('oC').textContent = r.best; $('more').hidden = !r.won; $('over').dataset.won = r.won; show('over');
  }, r.won ? 900 : 1300),
};

// ---------------------------------------------------------------- your finger
const ray = new THREE.Raycaster(), plane = new THREE.Plane(), trail = [], pts = new Map(), tcv = $('trail'), tx = tcv.getContext('2d');
function onPlane(x, y, h = 0) { ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam); plane.setFromNormalAndCoplanarPoint(new V3(0, 1, 0), root.localToWorld(new V3(0, h, 0))); const p = ray.ray.intersectPlane(plane, new V3()); return p && root.worldToLocal(p); }
const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
function reach(b) { const s = toScreen(b.pos), e = toScreen(b.pos.clone().add(root.worldToLocal(cam.getWorldPosition(new V3()).add(new V3(1, 0, 0).applyQuaternion(cam.quaternion))).sub(root.worldToLocal(cam.getWorldPosition(new V3()))).multiplyScalar(b.r))); return { s, r: Math.max(phone ? 26 : 20, Math.hypot(e.x - s.x, e.y - s.y)) }; }
function strike(ax, ay, bx, by, speed) {
  const len = Math.hypot(bx - ax, by - ay); if (len < 2 || speed < .25) return; let hit = false;
  for (const b of [...game.bugs]) { if (b.state === 'ko') continue; const { s, r } = reach(b); if (s.z > 1 || segDist(s.x, s.y, ax, ay, bx, by) > r) continue; const dir = aim(b, bx - ax, by - ay); if (game.flick(b, dir, clamp((speed - .25) / 2.2, 0, 1))) hit = true; }
  return hit;
}
/** a swipe on glass becomes a push across the table, or through the air for anything flying */
function aim(b, dx, dy) {
  const s = toScreen(b.pos), l = Math.hypot(dx, dy) || 1, a = onPlane(s.x, s.y, b.pos.y), c = onPlane(s.x + dx / l * 12, s.y + dy / l * 12, b.pos.y); let d = a && c ? c.sub(a).setY(0) : new V3(dx, 0, dy); if (d.lengthSq() < 1e-6 || d.length() > 4) d.set(dx, 0, dy); d.normalize();
  if (b.state === 'fly' && b.pos.y > .8) { d.y = clamp(-dy / l, -.3, 1) * .8; } return d;
}
canvas.addEventListener('pointerdown', (e) => {
  wake(); canvas.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, t0: e.timeStamp, far: 0, orbit: e.button === 2 || e.button === 1 });
  if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), s: root.scale.x, r: root.rotation.y, z: look.zoom, D: photo.dist, sp: photo.spin }; }
});
let pinch = null;
canvas.addEventListener('pointermove', (e) => {
  const p = pts.get(e.pointerId); if (!p) return; const evs = e.getCoalescedEvents?.() || [], st = body.dataset.state;
  if (pts.size >= 2) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x); if (st === 'place') { root.scale.setScalar(clamp(pinch.s * d / pinch.d, .5, 1.8)); root.rotation.y = pinch.r - (an - pinch.a); } else if (st === 'photo') { photo.dist = clamp(pinch.D * pinch.d / d, 6, 26); photo.spin = pinch.sp - (an - pinch.a); } else if (mode === 'desk') { look.zoom = clamp(pinch.z * pinch.d / d, .7, 1.25); look.tyaw = clamp(look.tyaw - (e.movementX || 0) * .003, -1.2, 1.2); } return; }
  if (st === 'photo') { photo.pitch = clamp(photo.pitch + (e.clientY - p.y) * .004, .2, 1.45); photo.spin += (e.clientX - p.x) * .005; p.x = e.clientX; p.y = e.clientY; $('tilt').value = photo.pitch; return; }
  if (st === 'title') { look.tyaw += (e.clientX - p.x) * -.004; look.tyaw = clamp(look.tyaw, -1, 1); p.x = e.clientX; return; }
  if (p.orbit) { look.tyaw -= (e.clientX - p.x) * .005; look.tpitch = clamp(look.tpitch + (e.clientY - p.y) * .004, .35, 1.3); p.x = e.clientX; p.y = e.clientY; return; }
  if (st !== 'play' || paused) return;
  for (const v of evs.length ? evs : [e]) { const dt = Math.max(4, v.timeStamp - p.t), d = Math.hypot(v.clientX - p.x, v.clientY - p.y); if (d < 3) continue; p.sp = (p.sp || 0) * .4 + d / dt * .6; p.far += d; strike(p.x, p.y, v.clientX, v.clientY, p.sp); trail.push({ x: v.clientX, y: v.clientY, t: performance.now(), id: e.pointerId }); p.x = v.clientX; p.y = v.clientY; p.t = v.timeStamp; }
});
function lift(e) {
  const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (!p || p.orbit) return; pinch = null;
  if (body.dataset.state === 'play' && !paused && p.far < 12 && e.timeStamp - p.t0 < 350 && e.type === 'pointerup') { let best = null, bd = 1e9; for (const b of game.bugs) { if (b.state === 'ko') continue; const { s, r } = reach(b), d = Math.hypot(s.x - e.clientX, s.y - e.clientY); if (d < r * 1.25 && d < bd) { bd = d; best = b; } } if (best) { const d = best.pos.clone().sub(game.eye).setY(0).normalize(); game.flick(best, best.state === 'fly' ? d.setY(.2) : d, .15, 'poke'); } }
}
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (body.dataset.state === 'photo') photo.dist = clamp(photo.dist * (1 + e.deltaY * .001), 6, 26); else look.zoom = clamp(look.zoom * (1 + e.deltaY * .0008), .7, 1.25); }, { passive: false });
addEventListener('keydown', (e) => { if (e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter')) return; if (body.dataset.state !== 'play') return; if (e.key === ' ') { e.preventDefault(); doSlam(); } else if (e.key === 'Escape' || e.key === 'p') pause(!paused); else if (e.key === 'ArrowLeft') look.tyaw -= .2; else if (e.key === 'ArrowRight') look.tyaw += .2; });
function drawTrail() {
  const r = Math.min(devicePixelRatio, 2), w = innerWidth * r | 0, h = innerHeight * r | 0; if (tcv.width !== w || tcv.height !== h) { tcv.width = w; tcv.height = h; } tx.setTransform(r, 0, 0, r, 0, 0); if (!trail.length && !drawTrail.dirty) return; tx.clearRect(0, 0, innerWidth, innerHeight); const now = performance.now(); while (trail.length && now - trail[0].t > 170) trail.shift(); drawTrail.dirty = trail.length > 0; tx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; if (a.id !== b.id) continue; const k = 1 - (now - b.t) / 170; tx.strokeStyle = `rgba(255,255,255,${.85 * k})`; tx.lineWidth = 13 * k * (i / trail.length); tx.beginPath(); tx.moveTo(a.x, a.y); tx.lineTo(b.x, b.y); tx.stroke(); }
}

// ---------------------------------------------------------------- screens
function doSlam() { if (game.slam()) $('slam').classList.remove('full'); }
function pause(on) { if (body.dataset.state !== 'play') return; paused = on; $('pause').hidden = !on; }
function begin(endless = false) { wake(); show('play'); paused = false; $('pause').hidden = true; $('boss').hidden = true; $('slam').classList.remove('full'); game.start(endless); hooks.items(); }
function toTitle() { ar?.stop(); ar = null; sheets.forEach((m) => root.remove(m)); sheets = []; mode = 'desk'; backdrop = null; desk.visible = true; table.sheet.visible = table.shade.visible = false; scene.background = null; root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.setScalar(1); sun.intensity = 3.4; sun.color.set(0xfff0da); scene.environmentIntensity = 1.15; game.blocks = desk.userData.blocks; renderer.autoClear = true; renderer.resetState(); grid.visible = false; root.visible = true; paused = false; $('pause').hidden = true; look.zoom = 1; size(); game.attract(); show('title'); renderer.setAnimationLoop(loop); }
const bare = () => { desk.visible = false; table.sheet.visible = table.shade.visible = true; game.blocks = []; game.reset(); game.state = 'idle'; game.layout(); };
const grid = new THREE.GridHelper(9, 9, 0xffffff, 0xffffff); grid.material.transparent = true; grid.material.opacity = .55; grid.position.y = .01; grid.visible = false; root.add(grid);

const WHY = {
  denied: ['The camera is switched off for this page', 'Allow the camera in your browser, then try again. If you opened this inside another app, open the link in Safari or Chrome.'],
  motion: ['Motion access is off', 'The game needs to feel the phone move to stay on your table. Reload the page and tap Allow when it asks.'],
  nocamera: ['No camera here', 'This device or app gives no camera to the page. Open the link in Safari or Chrome on your phone.'],
  desktop: ['Live AR needs a phone', 'Open this page on your phone. Here you can use a photo of your table, or ours.'],
  engine: ['Tracking did not load', 'Check your connection and try again. A photo of your table works too.'], start: ['Tracking did not start', 'Try again, or use a photo of your table.'],
};
async function goAR() {
  wake(); $('note').textContent = '';  const m = $('goAR'), label = m.textContent; m.disabled = true; m.textContent = 'Opening the camera';
  try {
    renderer.setAnimationLoop(null); mode = 'ar'; bare(); scene.background = null; renderer.autoClear = false; things = new AR.Things(); show('place'); $('placeMsg').textContent = 'Point at your table and move the phone slowly from side to side'; $('set').disabled = true; size(); root.visible = false; let good = 0;
    ar = await AR.start({ canvas, anyDevice: q.has('any'),
      onFrame: (f) => {
        cam.position.set(f.position.x, f.position.y, f.position.z); cam.quaternion.set(f.rotation.x, f.rotation.y, f.rotation.z, f.rotation.w); if (f.projection) { cam.projectionMatrix.fromArray(f.projection); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
        const ex = f.light?.exposure; if (typeof ex === 'number') { const k = clamp(1 + ex * .55, .45, 1.35); scene.environmentIntensity += (k * .95 - scene.environmentIntensity) * .05; sun.intensity += (k * 2.3 - sun.intensity) * .05; }
        if (body.dataset.state === 'place') {
          good = f.tracking === 'LIMITED' ? 0 : good + 1; cam.updateMatrixWorld(true); ray.setFromCamera(new THREE.Vector2(0, -.05), cam); const p = ray.ray.intersectPlane(new THREE.Plane(new V3(0, 1, 0), 0), new V3());
          if (p && p.distanceTo(cam.position) < 22) { root.visible = true; if (good < 2) root.position.copy(p); else root.position.lerp(p, .25); if (pts.size < 2 && !root.userData.turned) root.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - p.z); }
          if (good > 45 && root.visible && $('set').disabled) { $('set').disabled = false; $('placeMsg').textContent = 'Put lunch where you want it. Pinch to resize'; }
        } else if (game.wave < 1) { root.updateMatrixWorld(); things.add(f.points, (v) => root.worldToLocal(new V3(v.x, v.y, v.z))); }
      },
      draw: () => { renderer.resetState(); renderer.clearDepth(); frame(performance.now()); }, onLost: () => { toTitle(); fail('denied'); } });
  } catch (e) { console.warn(e); toTitle(); fail(e.message); } finally { m.disabled = false; m.textContent = label; }
}
function fail(k) { const [a, b] = WHY[k] || WHY.start; $('note').innerHTML = ''; const s = document.createElement('strong'); s.textContent = a + '. '; $('note').append(s, b); }
/** real things found on the table: unseen boxes that hide the bugs behind them */
function solid() { game.blocks = things.blocks(); sheets.forEach((m) => root.remove(m)); sheets = game.blocks.map((b) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(b.r * .85, b.r * .85, b.h, 12).translate(0, b.h / 2, 0), new THREE.MeshBasicMaterial({ colorWrite: false })); m.position.set(b.x, 0, b.z); m.renderOrder = -9; root.add(m); return m; }); }

function fitPhoto() { const im = backdrop.image, a = im.width / im.height, s = innerWidth / innerHeight; backdrop.matrixAutoUpdate = true; if (a > s) { backdrop.repeat.set(s / a, 1); backdrop.offset.set((1 - s / a) / 2, 0); } else { backdrop.repeat.set(1, a / s); backdrop.offset.set(0, (1 - a / s) / 2); } }
async function goPhoto(file) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { $('note').textContent = 'That picture could not be opened. Try a JPEG or a screenshot of it.'; return; }
  const c = document.createElement('canvas'), k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height)); c.width = bmp.width * k; c.height = bmp.height * k; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 404) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } const lum = (r * .3 + g * .59 + b * .11) / n / 255, mx = Math.max(r, g, b);
  backdrop = new THREE.CanvasTexture(c); backdrop.colorSpace = THREE.SRGBColorSpace; mode = 'photo'; bare(); scene.background = backdrop; scene.backgroundIntensity = 1; scene.environmentIntensity = clamp(.35 + lum * 1.1, .4, 1.15); sun.intensity = clamp(lum * 4.6, .9, 2.7); sun.color.setRGB(.6 + .4 * r / mx, .6 + .4 * g / mx, .6 + .4 * b / mx); table.chip.color.setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace); Object.assign(photo, { pitch: .75, dist: innerWidth < innerHeight ? 13 : 11, spin: 0 }); $('tilt').value = .75; grid.visible = true; cam.clearViewOffset(); size(); show('photo');
}

$('goAR').onclick = goAR; $('goDesk').onclick = () => { play('ui'); begin(); }; $('goPhoto').onclick = () => { wake(); $('file').click(); }; $('file').onchange = (e) => { const f = e.target.files[0]; if (f) goPhoto(f); e.target.value = ''; };
$('set').onclick = () => { fx.dust({ x: 0, y: 0, z: 0 }, 12, { size: .8, spread: 3 }); begin(); }; $('photoGo').onclick = () => { grid.visible = false; begin(); }; $('tilt').oninput = (e) => { photo.pitch = +e.target.value; };
for (const b of document.querySelectorAll('[data-home]')) b.onclick = toTitle; $('slam').onclick = doSlam; $('pauseB').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('again').onclick = () => begin(game.endless); $('more').onclick = () => { const { score, kos, strikes, best } = game; begin(true); Object.assign(game, { score, kos, strikes, best }); game.wave = WAVES.length - 1; game.next(); };
$('mute').onclick = () => { sound.on = !sound.on; $('mute').textContent = sound.on ? 'Sound on' : 'Sound off'; }; $('credB').onclick = () => $('credits').showModal(); $('credX').onclick = () => $('credits').close();
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

// ---------------------------------------------------------------- the clock
let shown = {}; const put = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } };
function frame(now, step) {
  const dt = step ?? Math.min(.05, Math.max(.001, (now - last) / 1000)); if (!step && last && now - last > 26 && now - last < 200) { if (++slowFrames > 90 && ratio > 1.2) { ratio = Math.max(1.2, ratio * .8); slowFrames = 0; size(); } } else slowFrames = Math.max(0, slowFrames - 1); last = now;
  placeCam(dt); cam.updateMatrixWorld(); root.updateMatrixWorld(true); game.eye.copy(root.worldToLocal(cam.getWorldPosition(new V3())));
  if (!paused) game.update(dt); if (mode === 'ar' && body.dataset.state === 'play' && (game.blockT = (game.blockT || 0) + dt) > 1 && game.wave < 1) { game.blockT = 0; solid(); }
  if (fx.shake > 0 && !still && mode !== 'ar') { const s = fx.shake * .05; cam.position.x += (Math.random() - .5) * s; cam.position.y += (Math.random() - .5) * s; }
  if (mode === 'ar') { const s = fx.shake * .02; root.position.y = still ? 0 : (Math.random() - .5) * s; }
  put('score', game.score, (v) => { $('score').textContent = v.toLocaleString(); }); put('meter', Math.round(game.meter * 100), (v) => { $('slam').style.setProperty('--k', v); $('slam').classList.toggle('full', v >= 100); $('slam').setAttribute('aria-disabled', v < 100); }); put('combo', game.combo > 1 ? game.combo : 0, (v) => { $('combo').textContent = v ? `${v} in a row` : ''; });
  if (mode === 'ar') renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); drawTrail();
}
const loop = (t) => frame(t);

/** little portraits of the lunch for the top of the screen, shot from the scans themselves */
function portraits() {
  const S = 128, rt = new THREE.WebGLRenderTarget(S, S, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, .1, 30), px = new Uint8Array(S * S * 4); s.environment = scene.environment; s.environmentIntensity = 1.3; const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(-2, 4, 3); s.add(l);
  $('lunch').replaceChildren(...game.items.map((it) => { const m = makeStill(game.lib.food[it.kind]), e = game.lib.food[it.kind].size, r = e.length() / 2; s.add(m); c.position.set(0, e.y / 2 + r * 2.4, r * 4.3); c.lookAt(0, e.y / 2, 0); renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(s, c); renderer.readRenderTargetPixels(rt, 0, 0, S, S, px); s.remove(m); const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), d = x.createImageData(S, S); for (let y = 0; y < S; y++) d.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4); x.putImageData(d, 0, 0); const i = document.createElement('i'); i.append(cv); return i; })); renderer.setRenderTarget(null); rt.dispose();
}

(async () => {
  try {
    size(); show('boot'); const [lib] = await Promise.all([loadAll((k) => { $('bar').style.transform = `scaleX(${k})`; }), buildDesk()]);
    game = new Game({ lib, root, table, fx, hooks }); dressDesk(lib); portraits(); toTitle(); if (!phone) { $('goDesk').classList.add('main'); $('goAR').classList.remove('main'); $('acts').prepend($('goDesk')); } if (AR.canTry() && phone) AR.preload().catch(() => {});
    globalThis.__omt = { game, frame, look, cam, root, photo, begin, goPhoto, stop: () => renderer.setAnimationLoop(null), step: (n, dt = 1 / 60) => { for (let i = 0; i < n - 1; i++) game.update(dt); frame(performance.now(), dt); }, renderer, toScreen, hooks, sound };
  } catch (e) { console.error(e); $('bootMsg').textContent = 'The table did not load. Reload to try again.'; }
})();
