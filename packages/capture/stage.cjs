// Sets a scene for a picture or a film: which table, which wave, how long in.
const path = require('path'), { ROOT } = require('../check/open.cjs'), BOT = path.join(__dirname, '../check/bot.js')
/** time inside the page moves only when it is told to, so a slow machine still films at full speed */
exports.clock = () => { const T = { on: false, now: 0, list: [] }, real = performance.now.bind(performance), later = setTimeout; globalThis.__clock = T; performance.now = () => T.on ? T.now : real(); globalThis.setTimeout = (f, ms = 0, ...a) => { if (!T.on) return later(f, ms, ...a); T.list.push({ f, at: T.now + ms }); return -T.list.length }
  T.go = (ms) => { T.now += ms; for (const x of T.list.filter((x) => x.at <= T.now)) x.f(); T.list = T.list.filter((x) => x.at > T.now); for (const a of document.getAnimations()) { a.pause(); const end = a.effect.getComputedTiming().endTime, n = (a.currentTime || 0) + ms; if (n >= end) a.finish(); else a.currentTime = n } } }
exports.set = async (p, { table = 'picnic', wave = 1, after = 5, every = .8, view }) => {
  await p.addScriptTag({ path: BOT })
  if (table === 'photo') { const tall = p.viewportSize().height > p.viewportSize().width; await p.setInputFiles('#file', path.join(ROOT, 'docs/media', tall ? 'table-phone.jpg' : 'table.jpg')); await p.waitForFunction(() => document.body.dataset.state === 'photo'); await p.evaluate((v) => { __omt.stop(); Object.assign(__omt.photo, v) }, view || { pitch: .36, dist: 10.5, spin: -.12 }); await p.evaluate(() => document.getElementById('photoGo').click()) }
  else await p.evaluate(() => document.getElementById('goDesk').click())
  await p.evaluate(([wave, after, every]) => { const o = __omt, g = o.game; o.step(1); if (wave > 1) { g.reset(); g.wave = wave - 2; g.next() } g.meter = .55; globalThis.tick = bot(every); for (let i = 0; i < after * 60; i++) tick(1 / 60); o.step(1) }, [wave, after, every])
}
