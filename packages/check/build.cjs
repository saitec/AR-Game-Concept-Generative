// The site has no bundler: the build copies what the browser needs into dist, and nothing else.
// three.js comes along from node_modules, so the game doesn't wait on anyone else's server to start.
const fs = require('fs'), path = require('path'), web = path.join(__dirname, '../../apps/web'), dist = path.join(web, 'dist')
fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(dist)
for (const f of ['index.html', 'js', 'assets']) fs.cpSync(path.join(web, f), path.join(dist, f), { recursive: true })
// follow the imports from the game's own files, and take only the parts of three.js they reach
const three = path.join(__dirname, '../../node_modules/three'), seen = new Set(), todo = ['build/three.module.min.js', 'LICENSE']
for (const f of fs.readdirSync(path.join(web, 'js'))) for (const [, a] of fs.readFileSync(path.join(web, 'js', f), 'utf8').matchAll(/from\s*'three\/addons\/([^']+)'/g)) todo.push('examples/jsm/' + a)
for (let f; (f = todo.pop());) { if (seen.has(f)) continue; seen.add(f); const src = path.join(three, f), to = path.join(dist, 'lib/three', f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(src, to); if (f.endsWith('.js')) for (const [, a] of fs.readFileSync(src, 'utf8').matchAll(/from\s*["'](\.[^"']+)["']/g)) todo.push(path.posix.join(path.posix.dirname(f), a)) }
const all = fs.readdirSync(dist, { recursive: true }).map((f) => path.join(dist, f)).filter((f) => fs.statSync(f).isFile())
console.log(`dist: ${all.length} files, ${(all.reduce((n, f) => n + fs.statSync(f).size, 0) / 1048576).toFixed(1)} MB`)
