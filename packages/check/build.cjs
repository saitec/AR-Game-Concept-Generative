// The site has no bundler: the build copies what the browser needs into dist, and nothing else.
const fs = require('fs'), path = require('path'), web = path.join(__dirname, '../../apps/web'), dist = path.join(web, 'dist')
fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(dist)
for (const f of ['index.html', 'js', 'assets']) fs.cpSync(path.join(web, f), path.join(dist, f), { recursive: true })
const all = fs.readdirSync(dist, { recursive: true }).map((f) => path.join(dist, f)).filter((f) => fs.statSync(f).isFile())
console.log(`dist: ${all.length} files, ${(all.reduce((n, f) => n + fs.statSync(f).size, 0) / 1048576).toFixed(1)} MB`)
