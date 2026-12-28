// Turns a .glb into the .json the game loads: npm run model -- some/thing.glb name
// The model travels as base64 text, because some hosts refuse to serve .glb files.
const fs = require('fs'), path = require('path'), [, , from, name] = process.argv
if (!from || !/^[a-z0-9-]+$/.test(name || '')) { console.log('Use it like this: npm run model -- path/to/thing.glb name'); process.exit(1) }
const glb = fs.readFileSync(from); if (glb.toString('latin1', 0, 4) !== 'glTF') { console.log('That is not a .glb file'); process.exit(1) }
if (glb.length > 730 * 1024) { console.log(`That is ${(glb.length / 1024).toFixed(0)} KB. Bring it under 730 KB first, phones have to load it`); process.exit(1) }
const to = path.join(__dirname, '../../apps/web/assets/models', name + '.json'); fs.writeFileSync(to, JSON.stringify({ glb: glb.toString('base64') })); console.log('Wrote ' + path.relative(process.cwd(), to))
