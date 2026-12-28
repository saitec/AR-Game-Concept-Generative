// Films the built game, one frame at a time, with the game's own sounds: npm run video. Needs ffmpeg.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { launch, open, ROOT } = require('../check/open.cjs'), { clock, set } = require('./stage.cjs')
const FPS = 30, RATE = 48000, MEDIA = path.join(ROOT, 'docs/media'), TMP = path.join(MEDIA, 'frames'), SFX = path.join(ROOT, 'apps/web/assets/sfx'), ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { maxBuffer: 1 << 28 })
const wide = { width: 1280, height: 720 }, tall = { width: 390, height: 844, scale: 2, phone: true }
const FILMS = {
  trailer: { screen: wide, scenes: [{ title: true, secs: 2 }, { table: 'photo', wave: 2, after: 3.4, every: .75, secs: 7 }, { wave: 5, after: 5, every: 1.1, secs: 6 }, { table: 'photo', wave: 6, after: 9, every: .8, secs: 6 }, { wave: 7, after: 1.2, every: .75, secs: 9 }] },
  phone: { screen: tall, scenes: [{ table: 'photo', wave: 2, after: 3.4, every: .75, secs: 7, view: { pitch: .33, dist: 14.5, spin: -.12 } }, { wave: 4, after: 8, every: .8, secs: 7 }] },
}
const takes = {}, sample = (n) => (takes[n] ||= new Float32Array(new Uint8Array(ff('-i', path.join(SFX, n + '.mp3'), '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-')).buffer))
function mix(sounds, secs, file) {
  const out = new Float32Array(Math.ceil(secs * RATE)); let dice = 5
  for (const { t, name, gain, rate, wait } of sounds) { const s = sample(name), take = (dice = (dice * 7 + 3) % 4), n = .49 * RATE / rate, at = Math.floor((t + wait) * RATE); for (let i = 0; i < n && at + i < out.length; i++) out[at + i] += (s[Math.floor(take * RATE + i * rate)] || 0) * gain * Math.min(1, (n - i) / 400) }
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * .8); fs.writeFileSync(file, Buffer.from(out.buffer))
}
async function film(stage, name, i, screen, scene) {
  const p = await open(stage, { ...screen, seed: 11 + i, init: clock }), dir = path.join(TMP, `${name}-${i}`), sounds = []; fs.mkdirSync(dir, { recursive: true })
  if (!scene.title) await set(p, scene); await p.evaluate((title) => { document.getElementById('pops').replaceChildren(); __clock.on = true; __clock.now = 1e6; globalThis.heard = []; globalThis.at = 0; __omt.sound.log = (name, gain, rate, wait) => heard.push({ t: at, name, gain, rate, wait }); if (title) globalThis.tick = (dt) => __omt.game.update(dt) }, !!scene.title)
  for (let f = 0; f < scene.secs * FPS; f++) { await p.evaluate((fps) => { at += 1 / fps; __clock.go(1000 / fps); tick(1 / fps); __omt.frame(performance.now(), 1e-6) }, FPS); await p.screenshot({ path: path.join(dir, String(f).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 93 }) }
  sounds.push(...await p.evaluate(() => heard)); await p.done(); mix(sounds, scene.secs, dir + '.f32')
  ff('-framerate', String(FPS), '-i', path.join(dir, '%04d.jpg'), '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', dir + '.f32', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-shortest', dir + '.mp4'); console.log(`${name} ${i + 1}: ${sounds.length} sounds`)
}
;(async () => {
  const stage = await launch(), only = process.argv[2], jobs = []; fs.rmSync(TMP, { recursive: true, force: true })
  for (const [n, f] of Object.entries(FILMS)) if (!only || n === only) f.scenes.forEach((s, i) => jobs.push(() => film(stage, n, i, f.screen, s)))
  const one = async () => { for (let j; (j = jobs.shift());) await j() }; await Promise.all([one(), one(), one(), one()]); await stage.close()
  for (const [n, f] of Object.entries(FILMS)) if (!only || n === only) { const list = path.join(TMP, n + '.txt'); fs.writeFileSync(list, f.scenes.map((_, i) => `file '${n}-${i}.mp4'`).join('\n')); ff('-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', path.join(MEDIA, n + '.mp4')) }
  const gif = (from, to, start, secs, w) => ff('-ss', String(start), '-t', String(secs), '-i', path.join(MEDIA, from), '-vf', `fps=12,scale=${w}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`, path.join(MEDIA, to))
  if (only !== 'phone') { gif('trailer.mp4', 'play.gif', 15, 6, 640); gif('trailer.mp4', 'crayfish.gif', 23, 6, 480) } if (only !== 'trailer') gif('phone.mp4', 'phone.gif', 0, 6, 300)
  fs.rmSync(TMP, { recursive: true, force: true }); console.log('done')
})()
