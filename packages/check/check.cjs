// Opens the built game like a player would. Each check fails with one plain sentence.
const fs = require('fs'), path = require('path'), { launch, open, ROOT } = require('./open.cjs')
const DIST = path.join(ROOT, 'apps/web/dist'), BOT = path.join(__dirname, 'bot.js'), PHOTO = path.join(ROOT, 'docs/media/table.jpg')
const HEAVIEST = 1000 * 1024, TOTAL = 6.2 * 1024 * 1024, TRIANGLES = 260000
const must = (ok, why) => { if (!ok) throw new Error(why) }, only = process.argv[2]
const swipe = async (p, at) => { await p.mouse.move(at.x - 60, at.y); await p.mouse.down(); await p.mouse.move(at.x + 70, at.y, { steps: 6 }); await p.mouse.up() }

;(async () => {
  const stage = await launch(), jobs = [], check = (name, f) => { if (!only || name.includes(only)) jobs.push([name, f]) }
  const page = async (o, f) => { const p = await open(stage, o); try { await f(p) } finally { await p.done() } }
  const play = (p, every, limit = 420) => p.evaluate(([every, limit]) => { let over = null; __omt.hooks.over = (r) => { over = r }; document.getElementById('goDesk').click(); __omt.step(1); const tick = bot(every); let t = 0; while (!over && t < limit) { tick(1 / 60); t += 1 / 60; for (const b of __omt.game.bugs) if (!isFinite(b.pos.x + b.pos.y + b.pos.z)) return { broken: b.kind } } return { ...over, t: Math.round(t), wave: __omt.game.wave } }, [every, limit])

  check('files', async () => {
    const all = fs.readdirSync(DIST, { recursive: true }).filter((f) => fs.statSync(path.join(DIST, f)).isFile()), size = (f) => fs.statSync(path.join(DIST, f)).size
    const fat = all.filter((f) => size(f) > HEAVIEST), sum = all.reduce((n, f) => n + size(f), 0); must(!fat.length, 'too heavy: ' + fat); must(sum < TOTAL, `the whole game is ${(sum / 1048576).toFixed(1)} MB`)
    for (const f of all.filter((f) => f.endsWith('.json'))) must(Buffer.from(JSON.parse(fs.readFileSync(path.join(DIST, f), 'utf8')).glb, 'base64').toString('latin1', 0, 4) === 'glTF', f + ' is not a model')
    const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8'), v = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/three/package.json'))).version; must(html.split(`three@${v}/`).length === 3, `index.html and package.json name different three.js versions (package.json has ${v})`)
    for (const [, f] of html.matchAll(/(?:href|src)="((?:assets|js)\/[^"]+)"/g)) must(all.includes(path.normalize(f)), 'index.html names a missing file: ' + f)
    must(all.includes(path.normalize('assets/share.jpg')), 'the share picture is missing')
  })
  for (const [width, height, phone] of [[360, 740, true], [844, 390, true], [1440, 900, false]]) check(`title at ${width}`, () => page({ width, height, phone }, async (p) => {
    await p.waitForTimeout(500); const r = await p.evaluate(() => ({ state: document.body.dataset.state, wide: document.documentElement.scrollWidth - innerWidth, off: [...document.querySelectorAll('#title button, h1')].filter((b) => { const q = b.getBoundingClientRect(); return q.left < 0 || q.right > innerWidth + 1 || q.top < 0 || q.bottom > innerHeight + 1 }).map((b) => b.textContent), small: [...document.querySelectorAll('button')].filter((b) => b.offsetWidth && b.offsetHeight < 44).map((b) => b.textContent.trim()) }))
    must(r.state === 'title', 'the title never came up'); must(r.wide <= 0, `scrolls sideways by ${r.wide} px`); must(!r.off.length, 'off the screen: ' + r.off); must(!r.small.length, 'too small to tap: ' + r.small); must(!p.errors.length, p.errors.join('; '))
  }))
  check('a real swipe', () => page({}, async (p) => {
    await p.click('#goDesk'); const at = await p.evaluate(() => { for (let i = 0; i < 1200; i++) { __omt.game.update(1 / 60); const b = __omt.game.bugs.find((b) => b.state === 'walk' && b.pos.y > .05); if (b) { __omt.step(1); return __omt.toScreen(b.pos) } } }); must(at, 'no bug came out')
    await swipe(p, at); const s = await p.evaluate(() => { const hit = __omt.game.bugs.some((b) => b.state === 'air') || __omt.game.kos > 0; for (let i = 0; i < 240; i++) __omt.game.update(1 / 60); return { hit, kos: __omt.game.kos, score: __omt.game.score, tri: __omt.renderer.info.render.triangles } })
    must(s.hit, 'the swipe did not hit the bug'); must(s.kos > 0 && s.score > 0, 'the hit bug was never counted'); must(s.tri < TRIANGLES, `too much to draw for a phone: ${s.tri} triangles`); must(!p.errors.length, p.errors.join('; '))
  }))
  check('a good player wins', async () => {
    // one flick a second that always lands. Luck plays a part, so it's the best of three games
    const games = await Promise.all([1, 2, 3].map(async (seed) => { let r; await page({ seed, width: 900, height: 600 }, async (p) => { await p.addScriptTag({ path: BOT }); r = await play(p, 1); must(!p.errors.length, p.errors.join('; ')) }); return r }))
    const broken = games.find((r) => r.broken); must(!broken, 'a bug left the world: ' + broken?.broken); const lost = games.filter((r) => !r.won); must(lost.length < 2, 'lost in ' + lost.map((r) => r.won === undefined ? 'a game that never ended' : `wave ${r.wave + 1}`).join(', '))
  })
  check('the crayfish stays', () => page({ width: 900, height: 600 }, async (p) => {
    // slamming the table again and again must not make it slip away: it leaves beaten, or with the cake
    const r = await p.evaluate(() => { const g = __omt.game; let over = null, seen = false; __omt.hooks.over = (r) => { over = r }; document.getElementById('goDesk').click(); g.reset(); g.wave = 5; g.next(); for (let t = 0; t < 40 && !over; t += 1 / 60) { const c = g.bugs.find((b) => b.kind === 'cray'); if (c) { seen = true; c.hp = 14 } else if (seen) return 'gone'; g.update(1 / 60); if (Math.floor(t * 2) !== Math.floor((t + 1 / 60) * 2)) { g.meter = 1; g.slam() } } return seen ? 'fine' : 'never came' })
    must(r === 'fine', r === 'gone' ? 'the crayfish vanished without being beaten' : 'the crayfish never came')
  }))
  check('doing nothing loses', () => page({}, async (p) => { await p.addScriptTag({ path: BOT }); const r = await play(p, Infinity); must(r.won === false, 'the bugs never took lunch') }))
  check('ends and starts again', () => page({ width: 390, height: 844, phone: true }, async (p) => {
    await p.tap('#goDesk'); await p.evaluate(() => __omt.game.finish(true)); await p.waitForFunction(() => document.body.dataset.state === 'over'); await p.tap('#more'); must(await p.evaluate(() => document.body.dataset.state === 'play' && __omt.game.wave === 7), 'Keep going did not start the endless waves')
    await p.tap('#pauseB'); await p.waitForTimeout(100); await p.tap('#pause [data-home]'); must(await p.evaluate(() => document.body.dataset.state) === 'title', 'Leave the table did not go back'); must(!p.errors.length, p.errors.join('; '))
  }))
  check('photo of a table', () => page({}, async (p) => { await p.setInputFiles('#file', PHOTO); await p.waitForFunction(() => document.body.dataset.state === 'photo', null, { timeout: 8000 }).catch(() => { throw new Error('the photo did not open') }); await p.click('#photoGo'); must(await p.evaluate(() => { __omt.stop(); __omt.step(300); return document.body.dataset.state === 'play' && !!__omt.game.table.holes.length }), 'no hole opened in the photo'); must(!p.errors.length, p.errors.join('; ')) }))
  check('no camera', () => page({ phone: true, width: 390, height: 844 }, async (p) => { await p.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError') }; for (const E of [globalThis.DeviceMotionEvent, globalThis.DeviceOrientationEvent]) if (E) E.requestPermission = async () => 'granted' }); await p.tap('#goAR'); await p.waitForFunction(() => /camera is switched off/.test(document.getElementById('note').textContent), null, { timeout: 8000 }).catch(() => { throw new Error('a refused camera gives no explanation') }); must(await p.evaluate(() => document.body.dataset.state) === 'title', 'a refused camera does not go back to the title') }))
  check('no 3D', () => page({ ready: false, init: () => { HTMLCanvasElement.prototype.getContext = () => null } }, async (p) => { await p.waitForFunction(() => /cannot draw 3D/.test(document.getElementById('bootMsg').textContent), null, { timeout: 8000 }).catch(() => { throw new Error('a browser without 3D gets no explanation') }) }))

  let failed = 0; const line = [...jobs], one = async () => { for (let j; (j = line.shift());) { const t = Date.now(); try { await j[1](); console.log(`ok    ${j[0]}  ${((Date.now() - t) / 1000).toFixed(0)}s`) } catch (e) { failed++; console.log(`FAIL  ${j[0]}  ${e.message.split('\n')[0]}`) } } }
  await Promise.all([one(), one(), one()]); await stage.close(); console.log(failed ? `\n${failed} failed` : '\nall good'); process.exit(failed ? 1 : 0)
})()
