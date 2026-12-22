# Ink Inc

A game built with [three.js](https://threejs.org) and [Vite](https://vite.dev).

## Run it

```sh
npm install
npm run dev
```

`npm run build` writes a production build to `dist/`. `npm test` checks the movement, the ink physics and the levels.

## Controls

Move with the arrow keys or A and D, jump with Space. Hold toward a wall to slide down it, and jump to kick off. Grab a ledge by falling past it, then press Up to climb or Down to let go. Round drawings roll under your feet: run inside a loop to roll it like a hamster wheel, or run left on top of a log to roll it right. Jump to get off. A gamepad works too. The feel is tuned in `src/player/tuning.js`.

## Code layout

- `src/main.js` starts the game and runs the list of systems.
- `src/core/` has the physics world (Rapier 2D), fixed-step loop, camera and level builder.
- `src/ink/` has drawing: the pen, ink reserves, and turning lines into physical objects. `inks.js` lists every ink and brush, `parts.js` joins strokes into one drawing, and `bend.js` makes drawings bend and snap under a load.
- `src/art/` has the ink line style, notebook paper and palette.
- `src/visuals/` has what brings the page to life, such as levels that sketch themselves in. It only watches the game and never changes how it plays.
- `src/game/` runs the levels: loading, hazards, the exit, grades and saved best runs.
- `src/weather/` has water and wind. `pool.js` makes the waves, `air.js` the wind that flows around things, and `silhouette.js` works out which spaces in a drawing are sealed or can hold water. `weather.js` uses all three to push whatever moves. The files that end in `Art.js` draw it.
- `src/levels/` has level descriptions, listed in play order in `index.js`. `playground.js` is a test area, opened with `?playground`. Add `#2` to the address to open the second level.

## Deployment

Every push to `main` is built and published to https://vonduzenstudios-create.github.io/ink-inc/ by GitHub Actions. Pull requests are built but not published.
