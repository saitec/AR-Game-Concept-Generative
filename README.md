# Off My Table

**Play it: https://saitec.github.io/AR-Game-Concept-Generative/**

Bugs are coming up through your table for your lunch. Flick them off.

It's an augmented reality game that runs in a web page. Point your phone at a real table and it breaks open: ladybirds, beetles, flies, hornets, crabs and one very big crayfish climb out and carry the food away. No app and no account.

![Crabs, beetles and ladybirds climbing out of holes in a real wooden table to steal the food](docs/media/play.gif)

There's a [longer film with sound](docs/media/trailer.mp4), and [every picture is in the tour](docs/tour.md).

**Want to make your own?** Read the [picture guide (PDF)](docs/build-your-own.pdf), and hand the [text version](docs/build-your-own.md) to your AI agent.

| On a phone | A photo of your table | The crayfish |
| --- | --- | --- |
| ![Playing on a phone](docs/media/phone.gif) | ![Bugs on a photographed table](docs/media/real-table.jpg) | ![The crayfish](docs/media/crayfish.gif) |

## How to play

- **Swipe across a bug** to flick it. The faster the swipe, the further it goes.
- **Tap a bug** to poke it.
- **Knock one bug into another** for a strike. Knock it into a hole or off the table for more.
- **Fill the meter, then Slam** to throw everything into the air.

There are seven waves, then an endless one called Leftovers. You lose if they take the cake, or if they take everything else.

There are three ways to play:

| Button | What it does | Works on |
| --- | --- | --- |
| Play on my real table | Live camera, the holes stay put as you walk around | Phones |
| Use a photo of my table | You take or pick a photo, and line the grid up with the tabletop | Anything |
| Play on this table | A picnic table that's ready to go | Anything |

## Start it on your computer

You need [Node](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:8080. Change a file, reload the page, and that's it. There's no bundler.

A phone only opens its camera on a secure `https` page, so live AR won't work from your computer's address. Test it on the live site, or on your own fork of it.

## What's in here

```
apps/web/           the game, this is what gets published
  index.html        every screen, button, word and style
  js/main.js        starts the game, camera, swipes, photo mode, screens
  js/game.js        the rules: waves, bugs, food, score
  js/table.js       the holes that open in the table
  js/assets.js      loads the models and makes the legs walk
  js/fx.js          dust, splats, sparks, shaking
  js/audio.js       plays the sounds
  js/ar.js          live camera tracking
  assets/           models, sounds, pictures
packages/check/     opens the game and plays it before anything goes live
packages/capture/   takes the screenshots and films the videos
packages/models/    turns a .glb into a file the game can load
docs/               the tour, the build-your-own guide, and all the pictures and films
.github/workflows/  check, then publish
```

## I want to change something

| I want to change | Go to |
| --- | --- |
| Words on the buttons and the title | `apps/web/index.html` |
| Colours, fonts, sizes | the `<style>` at the top of `apps/web/index.html` |
| Which bugs come in a wave, and how many | `WAVES` in `apps/web/js/game.js` |
| How fast, tough or heavy a bug is | `STATS` in `apps/web/js/game.js` |
| What's for lunch | `LUNCH` in `apps/web/js/game.js`, `FOOD` in `apps/web/js/assets.js` |
| How a hole looks | `apps/web/js/table.js` |
| A sound | swap the file in `apps/web/assets/sfx/` |
| A model | [follow these steps](CONTRIBUTING.md#add-or-swap-a-model) |
| What a refused camera says | `WHY` in `apps/web/js/main.js` |

## How it goes live

Push to `main`. GitHub installs everything, builds the site, and plays the game in a real browser. If every check passes, the new version replaces the old one. If one fails, the old version stays up and you get a red cross with one plain sentence about what broke. It usually takes a few minutes. You can watch in the [Actions tab](https://github.com/saitec/AR-Game-Concept-Generative/actions).

### Switching it on

This is done once per repository, by its owner:

1. Open [Settings, Pages](https://github.com/saitec/AR-Game-Concept-Generative/settings/pages).
2. Under **Source**, pick **GitHub Actions**.
3. Open the [Actions tab](https://github.com/saitec/AR-Game-Concept-Generative/actions/workflows/site.yml), press **Run workflow**, and wait for two green ticks.

If you fork this, do the same in your fork. Then change the address near the top of `apps/web/index.html`, so shared links show your picture and not this one.

### Undoing a change

Find the commit on GitHub, press **Revert**, and merge the pull request it makes. The older version goes live the same way. On your computer, it's this and then a push:

```bash
git revert HEAD
```

## What the checks protect

`npm run check` builds the site and then acts like a player:

- every file is there, none is too heavy, and the whole game stays under 7.1 MB
- the title fits on a small phone, on a phone held sideways and on a laptop, with buttons big enough to tap
- a real swipe sends a real bug flying and scores points
- a good player can win all seven waves, and someone who does nothing loses
- the crayfish never slips away without being beaten
- you can finish, keep going into the endless waves, pause, and leave
- a photo of a table opens and holes break through it
- a refused camera, and a browser without 3D, both get a plain explanation
- nothing on the page throws an error along the way

It takes under a minute. To run one check, add part of its name:

```bash
npm run check -- swipe
```

If your machine has no browser for the tests yet, run this once:

```bash
npx playwright install chromium
```

## Pictures and films

They all come from the built game, so they can be made again after any change:

```bash
npm run shots
```

```bash
npm run video
```

Filming draws every frame on its own and takes a while on a slow computer. It needs `ffmpeg`. The only sounds in the films are the game's own, placed where the game played them.

## How the trick works

The table has no real hole in it. The game lays an invisible sheet over your tabletop. You can't see it, but it hides anything below it. When a hole opens, a ragged gap is cut in that sheet, and through the gap you see a dark tunnel and whatever is climbing out of it. That's why it works on your real table, on a photo and on the picnic cloth with the same code.

The bugs are scans of real specimens, and a scan doesn't move. So the game works out which parts are legs from how far they are from the body, and swings them in opposite groups while the bug walks.

On a phone, the 8th Wall engine works out where the camera is. Once you set the table, it also looks for solid things standing on it, and the holes keep clear of them.

## If you're an agent

Read [AGENTS.md](AGENTS.md). It's under a page: the commands, what never to do, the tricky parts, and what done means. Then make the change, run `npm run check`, and look at a picture of it before you say it works.

## If you're a person

Read [CONTRIBUTING.md](CONTRIBUTING.md). You can change words from your browser without installing anything.

## Things to keep in mind

- **The live site is public.** So is everything in this repository. Don't put a photo of someone's home or face in it without asking them.
- **Nothing is uploaded.** The camera picture and any photo you pick stay on the phone. Keep it that way.
- **Two things come from other servers** while you play: the tracking engine from jsDelivr, and the fonts from Google. If jsDelivr is down, live AR won't start, but the photo and the picnic table still work.
- **The tracking engine isn't open source.** It's free for this kind of free game, but its licence asks for the credit line in the Credits box. Leave that line alone. Read [the licence](https://8thwall.org/docs/engine/license) before you charge for the game or put it in an advert.
- **Phones get hot.** Live AR runs the camera, the tracking and the 3D at once. Every heavier model costs somebody a smooth game.
- **Say what's yours.** If you add a model or a sound, add it to [THIRD-PARTY.md](THIRD-PARTY.md) and to the Credits box.

## Once a month

1. Open the live site on a phone and play one round on a real table.
2. Look at the [Actions tab](https://github.com/saitec/AR-Game-Concept-Generative/actions) for red crosses.
3. If you update three.js, change the version in `package.json`, run `npm install`, then `npm run check`. The build copies it into the site.
4. If the game looks different now, run `npm run shots` and commit the new pictures.

## What's still not perfect

- It hasn't been played on many real phones yet. The checks use a pretend one, so how steady the tracking feels and how smooth it runs still need real hands.
- The holes assume a flat table. A bumpy blanket will give the trick away.
- In live AR your hand is drawn under the bugs, not over them.
- In photo mode you line up the table yourself. The game doesn't guess it.
- The shadows always fall the same way, whichever side your lamp is on.
- There are sounds but no music.

## Whose work this is built on

All the models are CC0, found through [Prashant's 3D Model Library](https://prash820.github.io/3d-model-library/). The scans come from ffish.asia, floraZia, disc3d, the Virtual Museums of Małopolska and Poly Haven. The sounds are by Josh Comeau. [The full list is here](THIRD-PARTY.md).

## Licence

Our code is under the [MIT licence](LICENSE), so you can copy it, change it and use it in your own game. The models, the sounds and the tracking engine keep [their own licences](THIRD-PARTY.md).
