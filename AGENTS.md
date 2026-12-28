# For agents

A browser AR game. Static files, no bundler. `main` publishes itself to GitHub Pages when the checks pass.

## Commands

- `npm run dev` serves the source at http://localhost:8080
- `npm run check` builds and plays the game (under a minute). `npm run check -- swipe` runs one
- `npm run shots -- name` retakes one picture, `npm run video` films it all (slow, needs ffmpeg)
- `npm run model -- in.glb name` packs a model

## Where things are

Rules, waves, stats: `js/game.js`. Input, camera, screens, photo mode: `js/main.js`. Holes: `js/table.js`. Models and walking: `js/assets.js`. Tracking: `js/ar.js`. All in `apps/web/`. Every word and style is in `apps/web/index.html`.

## Never

- Never edit `apps/web/dist`, it's rebuilt every time
- Never use a path that starts with `/`. The site lives under `/AR-Game-Concept-Generative/`
- Never copy the 8th Wall engine into this repository, and never remove its credit line
- Never add a model or sound without a line in `THIRD-PARTY.md` and in the Credits box
- Never send camera pictures or photos anywhere
- Never use generated sound effects
- Never weaken a check to make it pass

## Tricky parts

- One unit is 10 cm. The table is the plane `y = 0`, centred on the cake.
- A hole is a gap in an invisible sheet that only writes depth. Whatever goes below `y = 0` must be drawn after that sheet, or it shows through the table. See `renderOrder` in `table.js`.
- Legs move in the vertex shader. `spec` in `BUGS` says how far from the body a leg begins. Wrong numbers make the body wobble.
- Models are `.json` files with a base64 `.glb` inside, because some hosts won't serve `.glb`.
- `globalThis.__omt` is for the checks and the camera: `stop()` freezes the clock, `step(n)` moves it, `toScreen(point)` finds a pixel. Keep it.
- The checks leave the tracking engine out, so they never test live tracking. Say so if you touch `ar.js`.
- `?any` in the address allows live AR on a laptop with a webcam.
- three.js is pinned in `package.json`. The build copies the parts the game uses into `dist/lib`, and the dev server reads them from `node_modules`.

## Words

Short and plain. No em dashes. Errors say what happened and what to do next.

## Done means

`npm run check` passes, you looked at a phone-sized picture of the change, the docs still tell the truth, and after the push the live address shows it.
