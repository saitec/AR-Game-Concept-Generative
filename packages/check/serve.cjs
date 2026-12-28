// A tiny static server. `npm run dev` uses it on the source, the checks and the camera use it on the build.
const http = require('http'), fs = require('fs'), path = require('path')
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg' }
/** serves dir under base, the way GitHub Pages serves a project under its own name */
exports.serve = (dir, port = 0, base = '/') => new Promise((ok) => {
  const root = path.resolve(dir), s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = u.startsWith(base) && path.join(root, u.slice(base.length).replace(/^$|\/$/, 'index.html'))
    if (!f || !f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.statusCode = 404; return r.end('not here') }
    r.setHeader('content-type', TYPE[path.extname(f).slice(1)] || 'application/octet-stream'); r.setHeader('cache-control', 'no-store'); r.end(fs.readFileSync(f))
  }).listen(port, () => ok({ url: `http://localhost:${s.address().port}${base}`, close: () => s.close() }))
})
if (require.main === module) exports.serve(process.argv[2] || 'apps/web', +process.argv[3] || 8080).then((s) => console.log('Open ' + s.url))
