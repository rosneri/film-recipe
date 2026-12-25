---
name: film-recipe
description: "Set up film-recipe beside a web project and make a marketing film of its app from a script: clips that name their steps, a fast run, and a second pass that adds clicks, waits, zooms and captions. Use when asked for a walkthrough, promo or product video made from the real app, or to film one again after the app changed."
---

# Make a film of an app

1. **Agree on the story first.** One person, one evening, one thing they get. Write the captions
   before any clip: each says one thing, and only what the screen shows. A film for a phone feed is
   30 to 60 seconds, and the first three seconds say why to watch.
2. **Make the demo data.** Names, pictures and numbers that look real and may be shown. Never film
   real people's data. Every run must start from the same data: give the world in `film.config.mjs`
   a fresh copy.
3. **Write a clip per screen** in `clips/`. Name each step for what the viewer sees ("the code"),
   wait with `shown`, never with a timer, and give `tap` an `until` when the app has to load.
4. **Film:** `film record`. Look at the frame of every step before anything else. A step filmed too
   early means a missing `until`.
5. **Write the film** in `films/<name>.json`: scenes, captions, and per shot `after`, `until`,
   `holds` and `focus`. Say why each scene is true in `proof`.
6. **Look at stills:** `film render films/<name>.json --stills scenes`, in both shapes. Check that
   captions fit, that the click lands on the button and that nothing private shows.
7. **Render, then add the song** with `film sound`. Use only music you have the rights to.

When the app changes, run `film record` and `film render` again. When someone asks for a longer look at
something, change its hold, not the clip.
