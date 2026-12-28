# Build your own AR game

A guide you can hand to an AI agent. It ends with a game that opens from a link and plays on a real table.

It uses [Off My Table](https://saitec.github.io/AR-Game-Concept-Generative/) as the worked example. That's a real game, and every file named below is in [its repository](https://github.com/saitec/AR-Game-Concept-Generative).

## Start in five minutes

**You need** a computer, a phone with a camera, a free GitHub account, [Node](https://nodejs.org) 20 or newer, and an AI agent that can write files and run commands. Claude Code and Codex both work.

1. Make an empty folder and open your agent in it.
2. Save [the text version of this guide](https://raw.githubusercontent.com/saitec/AR-Game-Concept-Generative/main/docs/build-your-own.md) in the folder as `GUIDE.md`. There's [a PDF](https://github.com/saitec/AR-Game-Concept-Generative/raw/main/docs/build-your-own.pdf) for reading.
3. Paste the message below. Change the first line to your own idea.

```text
Build this game: a small dragon hides behind the things on my table, and I flick peas at it.

Read GUIDE.md first and follow it stage by stage. Do one stage at a time. At the end of each stage, run its test, show me a phone-sized picture, tell me in plain words what works and what doesn't, and wait for my yes.

Never tell me something works if you haven't seen it work. Live AR can only be tested on my phone, so tell me exactly what to try there.
```

The rest of this guide is written for the agent. You can read it too.

## Rules for the agent

- **Ask before you spend.** Everything in this guide has a free route. If you want to use a paid service, name the price and wait.
- **Build the next stage only.** No menus, levels or settings that nobody asked for.
- **Camera pictures stay on the phone.** Never upload them, log them or save them.
- **Only use what you may share.** Write down the maker and the licence of every model, sound, font and library on the day you add it.
- **Make up your own creatures.** No characters, logos or names that belong to somebody else.
- **Say what you didn't test.** A passing test on a computer says nothing about tracking on a phone.

## What you are building

| Part | Job | In the example |
| --- | --- | --- |
| Rules | Who moves where, who wins | `apps/web/js/game.js` |
| Drawing | Models, light, shadows, with [three.js](https://threejs.org) | `main.js`, `assets.js`, `fx.js` |
| Tracking | Where the phone is, with the [8th Wall engine](https://8thwall.org/docs/engine/overview) | `ar.js` |
| The table | An invisible sheet that hides what is under it | `table.js` |
| Real things | Finding the cup, so creatures go around it | `Things` in `ar.js` |
| Tests | A script that plays the game | `packages/check/` |

There are three ways to play, and all three use the same rules:

1. **A drawn table.** Works on anything. You build this first.
2. **A photo of the player's table.** Works on anything with a picture on it.
3. **The live camera.** Works on phones.

Keep the first two even when the third works. They're what people see when the camera is refused, and they're what you can test on a computer.

---

## Stage 1. Write the game on one page

Write `PLAN.md`. Keep it to one screen.

- One sentence: what does the player do with their finger?
- How do you win, and how do you lose?
- Three creatures at most. For each one: what it wants, what it's good at, what beats it.
- How the real table matters. If the game would be the same on a blank screen, change the idea.

**Example.** Bugs climb out of holes in your table to steal lunch. You swipe to flick them. You lose if they take the cake.

**Done when** a stranger could read the page and explain the game back.

## Stage 2. Make it playable with plain boxes

Build one web page with three.js. Draw a flat table and use coloured boxes for everything. No models yet.

Settle these on day one, because they're painful to change later:

- **Size.** In the example, one unit is 10 cm. The table is the flat plane at height 0 and the game sits around the middle.
- **One parent.** Put everything that belongs to the game inside a single group called `root`. Later, placing the game on a real table means moving that one group.
- **Rules apart from drawing.** `game.update(dt)` moves the world on by a small step. It must work without a screen.
- **Repeatable luck.** Use a random generator that starts from a number you choose. The same number then gives the same game, so a bug can be played again. The example doesn't do this, and it's the first thing we'd add.
- **Touch.** Use pointer events, so a mouse and a finger go through the same code.

**Done when** you can win and lose with boxes, on a computer, in under three minutes.

**If it's not fun yet, stay here.** Better models won't fix it.

## Stage 3. Let a script play it

Write a test that opens the page in a real browser and plays. [Playwright](https://playwright.dev) does this for free.

The page needs a small handle for the test. The example keeps one on `globalThis.__omt`:

| Handle | What it does |
| --- | --- |
| `stop()` | Freezes the clock |
| `step(n)` | Moves the game on by `n` frames |
| `toScreen(point)` | Says which pixel a thing is at, so the test can swipe across it |

Test these things:

- a real swipe hits a real creature and scores
- a good player can win every level
- somebody who does nothing loses
- the title and buttons fit on a small phone
- a refused camera gives a plain explanation
- the page throws no errors

**Done when** one command runs it all in about a minute. The example uses `npm run check`.

## Stage 4. Swap the boxes for real models

**Free route.** Search [Poly Haven](https://polyhaven.com) for objects, or [this 3D model library](https://prash820.github.io/3d-model-library/), which searches many sites at once. Look for CC0, which means you can use it freely with no credit. Check the licence on the model's own page too.

**Your own creature.** Make or draw a picture first, then use an image-to-3D service such as Tripo or Meshy. Check its price and what its licence lets you do before you start. The picture decides the result:

- the whole thing in frame, from the front corner and slightly above
- soft, even light with no hard shadow
- a plain light background
- thick, clear shapes, with gaps between the legs

**Make each model light.** A phone is already busy with the camera.

| Limit | What the example uses |
| --- | --- |
| Triangles in one model | About 10,000 |
| Texture | 1024 pixels at most |
| File | Under 730 KB |
| The whole game | Under 7.1 MB, not counting the tracking engine |

[gltf-transform](https://gltf-transform.dev) does the shrinking:

```bash
npx @gltf-transform/cli optimize big.glb small.glb --texture-size 1024 --compress meshopt
```

The game then needs three.js's `MeshoptDecoder` to open that file. Look at the model again after shrinking. If it looks crumpled, shrink it less.

**Moving legs without an animator.** The example's bugs are scans, and a scan can't move. The game treats anything far enough from the body as a leg and swings those parts in opposite groups while the bug walks. See `BUGS` in `assets.js`.

**Done when** everything stands the right way up, the tests still pass, and the credits list is complete.

## Stage 5. Make it look like it belongs

Four things separate an object on a table from a sticker on a video.

1. **It touches the table.** Put a soft dark patch right under each thing. Fade it as the thing lifts off.
2. **It has a shadow.** Draw shadows on a plane that shows only the shadow. In three.js that's `ShadowMaterial`.
3. **It has the room's light.** Take the average colour and brightness of the picture and use them for your lamp.
4. **Real things cover it.** A creature behind a cup must be hidden by the cup.

The fourth one is a trick worth learning, because the whole example is built on it. A material can write depth without writing colour. You can't see it, but it hides whatever is behind it:

```js
const hider = new THREE.MeshBasicMaterial({ colorWrite: false });
const sheet = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), hider);
sheet.renderOrder = -10;   // draw it before the creatures
root.add(sheet);
```

- Lay it flat, and it hides everything below the table.
- Cut a gap in it, and you can see down into a hole. That's how the bugs break through.
- Stand it up as a cylinder where the cup is, and creatures disappear behind the cup.

**Done when** a still picture makes somebody ask which parts are real.

## Stage 6. Play on a photo

Before the live camera, let the player pick a photo of their table.

1. Show the photo as the background.
2. Draw a grid on the table plane.
3. Let the player tilt, turn and resize the grid until it lines up with the tabletop.
4. Hide the grid and start.

This is the quickest way to see your game on a real table, and it runs on a computer, so your tests can cover it. The example's version is `goPhoto` in `main.js`.

**Done when** the game looks right on three different photos, one of them taken in the evening.

## Stage 7. Put it online

Do this before live AR. **A phone only gives its camera to a secure `https` page**, so your computer's own address won't work.

GitHub Pages is free for a public repository. Push the game, open **Settings, Pages**, and pick **GitHub Actions** as the source. The example's `.github/workflows/site.yml` runs the tests first and publishes only if they pass.

- Use addresses without a leading `/`. A Pages site lives in a folder, so `/js/main.js` won't be found.
- Open the live address yourself after every push. A green tick isn't proof that the page works.

**Done when** the drawn table plays on your phone from a link.

## Stage 8. Hold it to the real table

Safari on the iPhone has no built-in AR for web pages, so you need a tracking engine. The 8th Wall engine is free, works in Safari and in Chrome on Android, and works out where the phone is many times a second.

Load it from its own address:

```html
<script async crossorigin="anonymous" data-preload-chunks="slam"
  src="https://cdn.jsdelivr.net/npm/@8thwall/engine-binary@1.0.0/dist/xr.js"></script>
```

**Read its [licence](https://8thwall.org/docs/engine/license).** The part that tracks the room is free to use but closed. You can put it in a commercial game. You can't change it, take it apart or sell it as a tool. Keep its copyright notice.

The example's `ar.js` is 59 lines and shows the whole thing. The order matters:

1. The player taps a button.
2. **Ask for motion access straight away, inside that tap.** On an iPhone, `DeviceMotionEvent.requestPermission()` is refused if you wait for anything else first.
3. Ask for the camera.
4. Load the engine.
5. Add three pipeline modules: the camera picture, the tracking, and your own.
6. On every update, copy the phone's position, rotation and lens to your three.js camera.
7. Draw your game **inside the engine's `onRender`**, straight after the camera picture. If you draw on your own clock, the game slides around.

Then let the player place the game:

- Send a ray from the middle of the screen down to the table plane, and move `root` there.
- Wait until tracking has been steady for a moment before you allow the **Set** button. The example waits for 45 good frames.
- Show one short line that says what to do: "Point at your table and move the phone slowly from side to side."

**Done when** you can put a creature by your cup, walk around the table, and find it still by the cup.

## Stage 9. See the things on the table

Tracking gives you a flat table. Without this stage, creatures walk straight through your cup. There are two ways to do it.

### Way one: use the tracker's own points

This is what the example does. While it tracks, the engine finds points on real things. Turn them on with `enableWorldPoints: true`.

1. Turn each point into table space.
2. Throw away points on the table itself, and points far away.
3. Sort the rest into squares of about 6 cm.
4. If a square has at least five different points above it, something is standing there.
5. Put an invisible cylinder in that square. It hides creatures, and the rules treat it as a wall.

It costs no download and almost no work for the phone. It's rough: it finds a patterned mug, and it can miss a plain white one.

### Way two: use a depth model

A depth model looks at one picture and guesses how far away everything is. Use this when creatures need to climb books, or when cover has to be exact.

| The table | What the depth model sees |
| --- | --- |
| ![A wooden table with flowers and a candle](media/table.jpg) | ![The same table in grey, bright where it is close](media/table-depth.jpg) |

```js
const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm');
const estimate = await pipeline('depth-estimation', 'onnx-community/depth-anything-v2-small', { dtype: 'q8' });
const { predicted_depth } = await estimate(pictureUrl);   // bigger number means closer
```

What you should know first:

- The model is a **27 MB download**. Load it only when the player starts a scan.
- Run it **once**, on one still picture. Running it all the time makes the phone hot.
- It gives you order, not centimetres. To get real heights, pick points you know are on the bare table. You know their true distance from the tracking. Fit `value = a / distance + b` through them, then use `a` and `b` for every other pixel.
- Store the result as a grid of heights. Low steps can be climbed, and tall ones are walls.
- Free the model's memory after the scan. Phones reload a page that uses too much.

**What we tested.** The code above ran in a desktop browser and made the grey picture in the table. The steps after it, from depth to heights, are the method. They aren't in the example game yet. We also tried a small Depth Anything 3 file with the same three lines, and it failed to run, so use version 2.

### If somebody moves the cup

The game won't notice. Neither way looks again after the start. Tell the player, or give them a **Scan again** button.

**Done when** a creature goes around your cup and disappears behind it.

## Stage 10. Test it where people will play

Use a real table, with real mess on it, in the evening. Record your phone's screen, and give the recording to your agent.

**Say what you see. Leave the reason to the agent.** "The whole game slides a little when I walk" helps more than "fix the tracking".

| You see | Try this |
| --- | --- |
| The camera never asks | The page isn't `https`, or it's open inside another app. Open the link in Safari or Chrome |
| Motion access is refused on an iPhone | Ask for it inside the tap, before anything else. Then reload the page and tap Allow |
| Everything floats or slides | Draw inside the engine's `onRender`, with the phone position from that same frame |
| Tracking never gets steady | Add light, put something with a pattern on the table, move slowly. Shiny and plain white tables are hard |
| Things look pasted on | Go back to stage 5. It's usually the dark patch under the object |
| It stutters after a minute | Something is piling up. Limit marks, crumbs and dead creatures, and use them again |
| The page reloads by itself | The phone ran out of memory. Load less, and free what's finished |
| The phone gets hot | Draw fewer pixels first, then fewer shadows |
| My finger hides the creature | Make the touch area bigger than the creature |

**Done when** you've played for ten minutes without a reload, on an iPhone and on an Android phone.

## Stage 11. Share it

- Put the credits where players can see them.
- Add a title, a description and a picture to the page, so the link looks good in a chat.
- Make the first screen explain itself. One sentence and one big button.
- Film the first ten seconds on a real table. That's what makes people tap.

**Done when** somebody opens your link and plays without asking you anything.

---

## Start from the example instead

You can run Off My Table and look inside while you build your own:

```bash
git clone https://github.com/saitec/AR-Game-Concept-Generative
```

```bash
cd AR-Game-Concept-Generative
```

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:8080. Good first questions for your agent:

- "Read `AGENTS.md`, then explain `table.js` to me like I've never seen code."
- "What are the smallest changes that would turn the bugs into mice?"
- "Which parts would a racing game on my kitchen floor need, and which could we drop?"

## Words

| Word | What it means |
| --- | --- |
| AR | Drawn things that seem to stand in your real room |
| Agent | An AI that can write files and run commands on your computer |
| three.js | A free library that draws 3D in a web page |
| Tracking | Working out where the phone is and where it's looking |
| Depth | How far away something is. The computer uses it to decide what covers what |
| CC0 | A licence that lets you use something freely, with no credit |
| Triangles | The flat pieces every 3D model is made of. Fewer is faster |

## Thank you

The idea of fighting on your own table came from [Table Wars](https://greenlightdash.pro/table-wars/) and [Desk Battle](https://desk-battle.vercel.app). The maker of Table Wars also wrote [a longer guide](https://greenlightdash.pro/learn/how-to-make-an-ar-battle-game-in-greenlight-dash/) for their own app, with good chapters on explosions and on balancing armies. This guide is our own, and it works with any agent.
