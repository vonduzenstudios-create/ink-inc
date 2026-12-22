# Ink Inc

A game built with [three.js](https://threejs.org) and [Vite](https://vite.dev).

## Run it

```sh
npm install
npm run dev
```

`npm test` checks the ink physics. `npm run build` writes a production build to `dist/`.

## Code layout

- `src/main.js` starts the game and runs the list of systems.
- `src/core/` has the physics world (Rapier 2D), fixed-step loop, camera and level builder.
- `src/ink/` has drawing: the pen, ink reserves, and turning lines into physical objects. `inks.js` lists every ink.
- `src/art/` has the ink line style and palette.
- `src/levels/` has level descriptions. `playground.js` is a test area.

## Deployment

Every push to `main` is built and published to https://vonduzenstudios-create.github.io/ink-inc/ by GitHub Actions. Pull requests are built but not published.
