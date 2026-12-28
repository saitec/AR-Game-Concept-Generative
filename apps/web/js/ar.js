// Finds the phone in space with the 8th Wall engine (Niantic Spatial, free under its own licence) and hands the pose to the game.
// It works in Safari on iPhone and Chrome on Android. Nothing from the camera leaves the phone.
const ENGINE = 'https://cdn.jsdelivr.net/npm/@8thwall/engine-binary@1.0.0/dist/xr.js';
let engine = null;
// The engine carries its WebAssembly as data: links and reads them with fetch. Pages that may not fetch data: links unpack them here instead.
const net = globalThis.fetch?.bind(globalThis);
globalThis.fetch = (u, o) => {
  const m = typeof u === 'string' && /^data:([^;,]*);base64,/.exec(u); if (!m) return net(u, o);
  const t = atob(u.slice(m[0].length)), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
  return Promise.resolve(new Response(b, { headers: { 'content-type': b[0] === 0 && b[1] === 97 ? 'application/wasm' : m[1] || 'application/octet-stream' } }));
};
export function preload() {
  return (engine ||= new Promise((ok, no) => {
    if (globalThis.XR8) return ok(globalThis.XR8);
    const s = document.createElement('script'), late = setTimeout(() => no(new Error('engine')), 45000);
    addEventListener('xrloaded', () => { clearTimeout(late); ok(globalThis.XR8); }, { once: true });
    s.onerror = () => { clearTimeout(late); no(new Error('engine')); }; s.async = true; s.crossOrigin = 'anonymous'; s.dataset.preloadChunks = 'slam'; s.src = ENGINE; document.head.append(s);
  }).catch((e) => { engine = null; throw e; }));
}
export const canTry = () => isSecureContext && !!navigator.mediaDevices?.getUserMedia;

/** call inside a tap. onFrame({position, rotation, projection, tracking, light, points}) then draw() once the camera picture is on the canvas */
export async function start({ canvas, height = 4.5, near = .05, far = 200, anyDevice = false, onFrame, draw, onLost }) {
  const D = globalThis.DeviceMotionEvent, O = globalThis.DeviceOrientationEvent;       // iOS: this has to come before the first await
  const motion = Promise.all([D?.requestPermission?.(), O?.requestPermission?.()]).catch(() => ['denied']);
  if (!canTry()) throw new Error('nocamera');
  if ((await motion).includes('denied')) throw new Error('motion');
  let probe; try { probe = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); } catch (e) { throw new Error(e?.name === 'NotAllowedError' ? 'denied' : 'nocamera'); }
  for (const t of probe.getTracks()) t.stop();
  const XR8 = await preload();
  if (!anyDevice && !XR8.XrDevice.isDeviceBrowserCompatible({ allowedDevices: XR8.XrConfig.device().MOBILE })) throw new Error('desktop');
  XR8.XrController.configure({ enableLighting: true, enableWorldPoints: true, scale: 'responsive' });
  return new Promise((ok, no) => {
    let first = false; const wait = setTimeout(() => no(new Error('start')), 25000);
    XR8.clearCameraPipelineModules();
    XR8.addCameraPipelineModules([XR8.GlTextureRenderer.pipelineModule(), XR8.XrController.pipelineModule(), {
      name: 'off-my-table',
      onStart: () => { XR8.XrController.updateCameraProjectionMatrix({ cam: { pixelRectWidth: canvas.width, pixelRectHeight: canvas.height, nearClipPlane: near, farClipPlane: far }, origin: { x: 0, y: height, z: 0 }, facing: { w: 1, x: 0, y: 0, z: 0 } }); },
      onUpdate: ({ processCpuResult: r }) => {
        const v = r?.reality; if (!v?.rotation || !v.position) return;
        onFrame({ position: v.position, rotation: v.rotation, projection: v.intrinsics, tracking: v.trackingStatus, light: v.lighting, points: v.worldPoints });
        if (!first) { first = true; clearTimeout(wait); ok({ recenter: () => XR8.XrController.recenter(), stop: () => { XR8.stop(); XR8.clearCameraPipelineModules(); } }); }
      },
      onRender: () => draw(),
      onCameraStatusChange: ({ status }) => { if (status === 'failed') { clearTimeout(wait); first ? onLost?.() : no(new Error('denied')); } },
      onException: (e) => { console.error(e); if (!first) { clearTimeout(wait); no(new Error('start')); } },
    }]);
    XR8.run({ canvas, webgl2: true, verbose: false, allowedDevices: anyDevice ? XR8.XrConfig.device().ANY : XR8.XrConfig.device().MOBILE });
  });
}

/** the engine's own 3D points tell where real things stand on the table: enough of them above one spot make a block bugs walk around and hide behind */
export class Things {
  constructor() { this.cells = new Map(); }
  add(points, toLocal) {
    for (const p of points || []) { const q = toLocal(p.position); if (q.y < .32 || q.y > 4 || Math.hypot(q.x, q.z) > 4.6 || Math.hypot(q.x, q.z) < 2) continue; const k = Math.round(q.x / .6) + ',' + Math.round(q.z / .6); let c = this.cells.get(k); if (!c) this.cells.set(k, c = { ids: new Map(), x: Math.round(q.x / .6) * .6, z: Math.round(q.z / .6) * .6 }); c.ids.set(p.id, q.y); }
  }
  blocks() { return [...this.cells.values()].filter((c) => c.ids.size >= 5).map((c) => { const h = [...c.ids.values()].sort((a, b) => a - b); return { x: c.x, z: c.z, r: .36, h: h[Math.floor(h.length * .8)] }; }).slice(0, 24); }
}
