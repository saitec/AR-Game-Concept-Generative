# Changing the game

You don't need to be a programmer for most of this.

## Change words from your browser

1. Open [apps/web/index.html](apps/web/index.html) on GitHub and press the pencil.
2. Find the words, change them, and leave the `<` and `>` parts alone.
3. Press **Commit changes** and pick **Create a new branch**.
4. Open the pull request. Wait for the green tick, then merge.

It's live a few minutes later.

## The proper way

```bash
git switch -c my-change
```

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:8080 and play. When you like it:

```bash
npm run check
```

Commit, push your branch, and open a pull request. Say what changed for the player, and add a picture if it looks different.

## Common jobs

### Make a wave easier or harder

Open `apps/web/js/game.js` and find `WAVES`. Each bug line reads like this:

```
['lady', 9, 0, .85, 3]
  who   how many   starts after (seconds)   seconds between   how many at once
```

Fewer bugs, or more seconds between them, is easier. Then run `npm run check`. It plays the whole game and tells you if a good player can still win.

### Change how a bug behaves

`STATS` in the same file has one line per bug: hits it takes, weight, speed, size for hitting, and points.

### Add or swap a model

1. Find a CC0 model. [Prashant's library](https://prash820.github.io/3d-model-library/) is a good place to look.
2. Make it small: under 730 KB, about 10,000 triangles, textures no bigger than 1024 pixels. [gltf-transform](https://gltf-transform.dev) does this in one go.
3. Turn it into a file the game loads:

```bash
npm run model -- path/to/ant.glb ant
```

4. Add a line for it in `BUGS` or `FOOD` in `apps/web/js/assets.js`. Copy the line of the most similar one and change the numbers until it stands the right way up.
5. A new bug also needs a line in `STATS`, and a place in `WAVES`.
6. Add who made it to `THIRD-PARTY.md` and to the Credits box in `index.html`.

### Swap a sound

Each file in `apps/web/assets/sfx/` holds four takes, starting at 0, 1, 2 and 3 seconds. The game picks one at random. Keep that shape. Use real recordings that you're allowed to share.

### Try it on a phone

Merge it and open the live site, or push to your own fork with Pages switched on. The camera needs `https`, so your computer's address won't do.

### Take new pictures

```bash
npm run shots -- crayfish
```

Without a name it takes them all. Look at every picture before you commit it.

## Reviewing someone's change

1. Is the tick green?
2. Play it on your computer for one minute.
3. Is it still easy to read on a phone?
4. New model or sound? Check it's credited and allowed.
5. Did the pictures change? Look at them.

## You see this, do that

| You see | Do this |
| --- | --- |
| `too heavy: assets/...` | Make that model smaller |
| `the whole game is ... MB` | Something big was added. Shrink it, or raise the limit on purpose in `packages/check/check.cjs` |
| `lost in wave 5, wave 6` | A good player can't win any more. Make that wave easier |
| `index.html and package.json name different three.js versions` | Change the version in both places |
| `Executable doesn't exist` | Run `npx playwright install chromium` |
| "Live AR needs a phone" | That's right on a laptop. Use a photo, or the picnic table |
| "The camera is switched off for this page" | Allow the camera in the browser settings and reload |
| Checks are green, but the site is old | Reload, wait a minute, then look at the **live** job in Actions |
| The **live** job fails and says Pages isn't found | Settings, Pages, Source: GitHub Actions, then run it again |
