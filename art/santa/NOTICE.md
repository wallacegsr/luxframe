# Santa's artwork and map

LuxFrame itself is MIT licensed. What's in this folder isn't LuxFrame's own,
and keeps its own licenses. It's built into `luxframe-santa.js`.

## Artwork

`sleigh/`, `village/*.svg`, `marker.png` and `northpole.png` are from
[Google Santa Tracker](https://github.com/google/santa-tracker-web) (commit
2abbe519a55bd4d4a451e9281950d8642e1f6567, `static/img/sleigh`,
`static/img/tracker` and `static/scenes/modvil/img/village`). Copyright Google
LLC, licensed under [Creative Commons Attribution 4.0
International](https://creativecommons.org/licenses/by/4.0/). Not modified.

`reindeer/` and `floe.svg` were drawn for LuxFrame, adapted from the same
project's: the reindeer from its Rudolph, in his colors and with new poses to
gallop in eight directions and potter about at home, and the ice from its
`northpole.png`, made wider. They're under the same license, and aren't Google's
own drawings.

## Code

These are adapted from Google Santa Tracker, Copyright Google LLC, by way of
[Santa Tracker for Home
Assistant](https://github.com/tinyjettyapps/santa-tracker-home-assistant),
Copyright 2026 Shaun Lim, both under the [Apache License
2.0](https://www.apache.org/licenses/LICENSE-2.0):

- `village.css`: the village's layout and its elves' animations;
- `src/santa/route.ts`: the route's timing, the presents and the headings;
- `src/santa/map.ts`: the map's projection, cameras, labels and trail;
- `src/santa/scene.ts`: how the sleigh moves, the map's colors and the look of
  the green panel.

Changed for LuxFrame: rewritten around a route fetched by the tablet, a map
layer that's moved rather than redrawn, a view of the whole world, LuxFrame's
languages and type, and a preview. An elf who flickers in the original sits
still.

## Map

`world.svg` and `labels.json` are made from [Natural
Earth](https://www.naturalearthdata.com/), which is in the public domain, by
Santa Tracker for Home Assistant.

## Route

Santa's route isn't here. The tablet fetches it from Google's public Santa
Tracker API while a Santa page or tile is on the dashboard.

LuxFrame isn't affiliated with or endorsed by Google.
