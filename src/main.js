import { tickLines } from './art/lines.js';
import { buildLevel } from './core/level.js';
import { Loop } from './core/loop.js';
import { createPhysics } from './core/physics.js';
import { View } from './core/view.js';
import { Drawing } from './ink/drawing.js';
import { playground } from './levels/playground.js';
import { Player } from './player/player.js';
import { Visuals } from './visuals/index.js';

const physics = await createPhysics();
const { RAPIER, world } = physics;
const view = new View();
const level = buildLevel(playground, { RAPIER, world, physics, scene: view.scene });

// Parts of the game that run each tick. All methods are optional:
//   fixedUpdate(dt)        just before each physics step
//   render(alpha, realDt)  once per frame; alpha is how far we are between two steps
//   reset()                put everything back for a fresh try at the level
const systems = [];

const player = new Player({
  RAPIER, world, scene: view.scene, spawn: level.spawn, bottom: level.bounds.bottom - 3,
});
systems.push(player);

// What the camera follows: anything with x and y.
const cameraTarget = () => player.position;

const loop = new Loop({
  fixedUpdate(dt) {
    for (const system of systems) system.fixedUpdate?.(dt);
    physics.step(dt);
  },
  render(alpha, realDt) {
    physics.render(alpha);
    for (const system of systems) system.render?.(alpha, realDt);
    tickLines(realDt);
    // Hold the page still under the pen.
    if (!drawing.drawing) view.follow(cameraTarget(), level.bounds, realDt);
    view.render();
  },
});

const drawing = new Drawing({
  physics, view, loop, ink: level.ink, killY: level.bounds.bottom - 10,
  getPlayerCollider: () => player.collider,
});
systems.push(drawing);

const visuals = new Visuals({ physics, view, loop, getPlayer: () => player.position });
systems.push(visuals);

function restart() {
  level.reset();
  for (const system of systems) system.reset?.();
  view.snap(cameraTarget(), level.bounds);
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey) restart();
});

view.snap(cameraTarget(), level.bounds);
visuals.openPage(level);
view.renderer.setAnimationLoop((now) => loop.frame(now));

// For the browser console and automated checks.
if (import.meta.env.DEV) window.game = { physics, view, level, loop, systems, player, drawing, visuals, restart };
