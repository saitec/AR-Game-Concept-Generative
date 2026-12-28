// Takes every picture in docs/media from the built game: npm run shots, or npm run shots -- name
const path = require('path'), { launch, open, ROOT } = require('../check/open.cjs'), { set } = require('./stage.cjs'), only = process.argv[2]
const laptop = { width: 1280, height: 800, scale: 1.5 }, phone = { width: 390, height: 844, scale: 2, phone: true }
const SHOTS = [
  ['title', laptop], ['title-phone', phone],
  ['real-table', laptop, { table: 'photo', wave: 4, after: 9, every: 2.6 }], ['real-table-phone', phone, { table: 'photo', wave: 2, after: 9, view: { pitch: .33, dist: 14.5, spin: -.12 } }],
  ['ladybirds', laptop, { wave: 1, after: 9, every: 2 }], ['flies-phone', phone, { wave: 3, after: 8, every: 1.5 }], ['rhino', laptop, { wave: 4, after: 12, every: 1.6 }],
  ['hornets', laptop, { wave: 5, after: 9, every: 2.4 }], ['crabs-phone', phone, { wave: 6, after: 11, every: 1.4 }], ['crayfish', laptop, { wave: 7, after: 11, every: 1.6 }],
  ['share', { width: 1200, height: 630 }, { table: 'photo', wave: 4, after: 9, every: 3, share: true }], ['icon', { width: 1280, height: 800, scale: 2 }],
  ['match-photo-phone', phone, { match: true }], ['won-phone', phone, { over: true }],
]
;(async () => {
  const stage = await launch(), line = SHOTS.filter(([n]) => !only || n === only)
  const one = async () => { for (let s; (s = line.shift());) { const [name, screen, scene] = s, p = await open(stage, screen)
    if (scene?.match) { await p.setInputFiles('#file', path.join(ROOT, 'docs/media/table-phone.jpg')); await p.waitForFunction(() => document.body.dataset.state === 'photo'); await p.evaluate(() => { __omt.stop(); Object.assign(__omt.photo, { pitch: .33, dist: 14.5, spin: -.12 }); __omt.step(2) }) }
    else if (scene?.over) { await set(p, { wave: 7, after: 1 }); await p.evaluate(() => { Object.assign(__omt.game, { score: 14250, kos: 186, strikes: 58, best: 31 }); __omt.game.finish(true) }) }
    else if (scene) await set(p, scene); else await p.evaluate(() => __omt.step(20))
    await p.waitForTimeout(3200); await p.evaluate(() => __omt.step(1))
    // the two pictures the site itself uses: the link preview, and a ladybird for the browser tab
    if (scene?.share) { await p.evaluate(() => { document.getElementById('hud').style.display = 'none'; const h = document.createElement('h1'); h.innerHTML = 'Off My<br>Table'; h.style.cssText = 'position:absolute;left:44px;top:36px;font-size:120px'; document.body.append(h) }); await p.screenshot({ path: path.join(ROOT, 'apps/web/assets/share.jpg'), type: 'jpeg', quality: 86 }); console.log(name); await p.done(); continue }
    if (name === 'icon') { const at = await p.evaluate(() => { for (const u of document.querySelectorAll('.ui')) u.style.display = 'none'; const b = __omt.game.bugs.find((b) => b.kind === 'lady'); return __omt.toScreen(b.pos) }); await p.screenshot({ path: path.join(ROOT, 'apps/web/assets/icon.png'), clip: { x: at.x - 64, y: at.y - 64, width: 128, height: 128 } }); console.log(name); await p.done(); continue }
    await p.screenshot({ path: path.join(ROOT, `docs/media/${name}.jpg`), type: 'jpeg', quality: 86 }); console.log(name); await p.done() } }
  await Promise.all([one(), one(), one()]); await stage.close()
})()
