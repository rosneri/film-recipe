# Film recipe

**Marketing films of your own app, from a script.** Playwright runs your app fast and writes down
every step and click. A second command turns that into a film: a phone, clicks you can see, waits,
zooms, captions. When the app changes, run it again and get the same film with the new screens.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node 22](https://img.shields.io/badge/node-22-339933.svg)
![Built on Playwright](https://img.shields.io/badge/built%20on-Playwright-2EAD33.svg)

![A frame of the example film: a phone with a made-up plant app beside the words One tap, and it remembers](docs/tour.jpg)

Sibling of [proof-recipe](https://github.com/rosneri/proof-recipe): that one proves that a flow
works, this one shows it to people who have never seen your app.

## Quick start

You need Node 22, ffmpeg and a Chromium that matches your Playwright version.

```sh
git clone https://github.com/rosneri/film-recipe && cd film-recipe
npm install
npx playwright install chromium   # or set FILM_CHROMIUM to a browser you already have
npm run example                   # films Fernwell, a small made-up plant app in example/
```

The film is in `example/out/`, once wide (1920×1080) and once tall (1080×1920).

## How it works

```
clips/water-a-plant.mjs ──record──▶ footage/water-a-plant/ ──render──▶ out/tour-en-wide.mp4
the test, without waits             frames + clip.json                 films/tour.json says
                                    (steps and clicks)                 the waits and captions
```

**1. The run is fast.** A clip is a Playwright script that names its steps. It never waits for a
viewer:

```js
export default {
  world: "shop",
  start: "/",
  async run({ page, step, tap, scroll, shown }) {
    await shown(page.getByRole("button", { name: /Boston fern/ }));
    await step("the list");
    await tap(page.getByRole("button", { name: /Boston fern/ }));
    await step("the fern opens");
    await tap(page.getByRole("button", { name: "Water it" }), page.getByText("Watered today"));
    await step("watered");
  },
};
```

The page's clock is stepped one frame at a time, so motion is smooth on a slow machine too. Only
frames in which something moves are kept, and loading is left out.

**2. The run leaves a JSON.** `footage/<clip>/clip.json`:

```json
{
  "fps": 30, "frames": 80,
  "taps": [{ "at": 1.53, "x": 0.5, "y": 0.17 }],
  "steps": [{ "name": "the list", "frame": 0 }, { "name": "the fern opens", "frame": 63 }]
}
```

**3. The film adds the rest.** `films/tour.json` says, by the steps' names, where a shot starts and
stops and how long the picture waits:

```json
{
  "id": "water",
  "seconds": 6,
  "caption": { "en": "One tap, and it remembers." },
  "proof": "Watering a plant adds today to its week",
  "shots": [{
    "clip": "water-a-plant",
    "after": "the list",
    "holds": { "the fern opens": 1.2, "watered": 2 },
    "focus": { "at": 2.6, "y": 0.62, "scale": 1.25 }
  }]
}
```

Change a wait, a caption or a zoom and render again. Nothing is filmed twice.

## Commands

| Command | What it does |
| --- | --- |
| `film record [clip…]` | Films all the clips, or those you name. `--together 3` sets how many at once |
| `film render <film.json>` | Makes the film. `--shape wide\|tall\|all`, `--stills scenes` for one picture a scene, `--stills 2,5.5` for moments, `--draft` to go on in spite of problems |
| `film sound <film.json> --song <file> --video <film.mp4>` | Lays a song under it, faded and at one loudness. `song.from` in the film is where the song starts |
| `film phone <recording> --name <clip>` | Turns a simulator's or a phone's own recording into a clip. `--marks marks.json` holds its `taps` and `steps`, with `at` in the recording's seconds |

All take `--config film.config.mjs`, `--footage <folder>`, `--out <folder>` and `--lang en`.
Look at the stills before you render: it takes seconds.

## Your app

`film.config.mjs`:

```js
import { folderWorld, startedApp } from "film-recipe";

export default {
  lang: "en",
  worlds: {
    shop: () => startedApp({ command: "npm", args: ["start"], base: "http://localhost:3000" }),
    demo: folderWorld("demo-site"),
  },
  people: {
    dana: async ({ page, base }) => {
      await page.goto(new URL("/sign-in", base).href);
      await page.getByLabel("Email").fill("dana@example.com");
      await page.getByRole("button", { name: "Sign in" }).click();
      await page.waitForURL("**/home");
    },
  },
  theme: { colors: { background: "#11131a", glow: "#3b4a7a", accent: "#9db4ff" }, logo: "logo.svg" },
};
```

- **A world** is where a clip is filmed: a function that answers `{ base, close }`. Start every run
  from the same data, for example a fresh copy of a demo database, and every run gives the same film.
- **A person** signs in once per run; clips name who they are with `as: "dana"`.
- `screen` sets the phone's size, and `screen.context` any Playwright context option.
- `prepare({ context, base, lang })` runs before each page opens, for a language cookie or a route.
- `theme` has `colors`, a `title` and a `text` font (`{ family, weight, file }`), a `logo` for the
  last scene and a `note` per language for scenes marked `"example": true`.

## What a clip can do

| Call | What it does |
| --- | --- |
| `step(name)` | Films until the picture is still, and names that moment |
| `tap(target, until?)` | Taps and writes down where. With `until`, loading is left out until that shows |
| `drag(target, onto, seconds)` | Drags one element onto another with a finger, which the film draws |
| `scroll(pixels, seconds)` | Scrolls the page's main list, softly |
| `type(text)` | Types letter by letter |
| `play(seconds)` | Films things that never stop moving |
| `shown(target)` | Waits, off camera, until something shows |

`page` is Playwright's own page for everything else.

## What a film can say

- A scene has `id`, `seconds`, `caption` and up to two `shots`. `kicker` is the small line above the
  caption, and `last` marks the end card.
- A shot has `clip`, `after`, `until`, `holds`, `from` (skip seconds), `cut` (the scene may end first), `speed`, `focus`
  (`at`, `x`, `y`, `scale`, `only: "wide"`), `light` (`top`, `bottom`, `side`, `at`: one part of the screen stays lit and the rest
  goes dark; with `stay` it moves there from the last scene) and `clock`. Steps without a hold share the time that is left.
- `graphic` draws pictures from `footage/pictures/` in place of a phone, or beside the words: `wall`,
  `lineUp`, `climb`, `shelves` and `posters`.
- The first scene starts already open, with no fade: apps and sites show a film's first frame as its picture.
- `proof` says why the scene is true. A scene that shows the app without one is a problem.

`film render` stops and tells you when a caption is too long to read in the language it renders, a step was never recorded or
the waits don't fit the scene.

## Film only what you may show

Film demo data on your own machine, never real people. Check that you may use every name, photo and
song in it.

## License

[MIT](LICENSE). The example app, its plants and its pictures are made up.
