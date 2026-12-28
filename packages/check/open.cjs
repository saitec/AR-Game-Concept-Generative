// Opens the built game in Chromium, at the sub-path GitHub Pages uses. three.js comes from node_modules, so a run never waits on a CDN.
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), { serve } = require('./serve.cjs')
const ROOT = path.join(__dirname, '../..'), THREE = path.join(ROOT, 'node_modules/three')
const own = '/opt/pw-browsers/chromium' // some cloud machines come with a browser here
exports.ROOT = ROOT
exports.launch = async () => {
  const site = await serve(path.join(ROOT, 'apps/web/dist'), 0, '/AR-Game-Concept-Generative/')
  const browser = await chromium.launch({ executablePath: fs.existsSync(own) ? own : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  return { site, browser, close: async () => { await browser.close(); site.close() } }
}
/** one page with the game loaded and its clock stopped; ready false leaves it alone */
exports.open = async ({ site, browser }, { width = 1280, height = 800, scale = 1, phone = false, seed = 7, ready = true, init } = {}) => {
  const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: phone, isMobile: phone }), p = await c.newPage(), errors = []
  p.on('pageerror', (e) => errors.push(e.message)); p.on('response', (r) => { if (r.status() > 399) errors.push('missing ' + r.url().replace(site.url, '')) })
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  await p.route('https://cdn.jsdelivr.net/npm/three@*/**', (r) => r.fulfill({ path: path.join(THREE, r.request().url().split(/three@[^/]+\//)[1]), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }))
  await p.route('https://cdn.jsdelivr.net/npm/@8thwall/**', (r) => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: '' }))  // the tracking engine needs a real camera, so it stays out of the checks
  await p.addInitScript((s) => { Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }, seed) // the same dice every run
  if (init) await p.addInitScript(init)
  await p.goto(site.url)
  if (ready) { await p.waitForFunction(() => globalThis.__omt, null, { timeout: 60000 }); await p.evaluate(() => __omt.stop()) }
  p.errors = errors; p.done = () => c.close(); return p
}
