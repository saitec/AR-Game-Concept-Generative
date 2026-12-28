// Every sound is a recording from github.com/joshwcomeau/button-sounds (MIT). Each file holds four takes, one a second.
const NAMES = ['hit', 'poke', 'slam', 'pop', 'clink', 'splat', 'good', 'bad', 'crack', 'ui'], buf = {};
let ctx = null, out = null; export const sound = { on: true, log: null };
export function wake() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return;
  ctx = new A(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
  for (const n of NAMES) fetch(new URL(`../assets/sfx/${n}.mp3`, import.meta.url)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { buf[n] = b; }).catch(() => {});
}
export function play(name, { gain = 1, rate = 1, wait = 0 } = {}) {
  sound.log?.(name, gain, rate, wait);
  if (!ctx || !buf[name] || !sound.on) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(), take = Math.floor(Math.random() * Math.min(4, Math.floor(buf[name].duration)));
  s.buffer = buf[name]; s.playbackRate.value = rate * (.94 + Math.random() * .12); g.gain.value = gain; s.connect(g).connect(out); s.start(ctx.currentTime + wait, take, .19 + .3);
}
