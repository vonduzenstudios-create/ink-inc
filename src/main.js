import { tickLines } from './art/lines.js';
import { Loop } from './core/loop.js';
import { loadPhysics } from './core/physics.js';
import { View } from './core/view.js';
import { Game } from './game/game.js';
import { chapters, levels } from './levels/index.js';
import { playground } from './levels/playground.js';

await loadPhysics();
const view = new View();
const loop = new Loop({
  beginFrame: (realDt) => game.beginFrame(realDt),
  fixedUpdate: (dt) => game.fixedUpdate(dt),
  render(alpha, realDt) {
    game.render(alpha, realDt);
    tickLines(realDt);
    view.render();
  },
});

// Add ?playground to the address for the test area, or a level's number or id, such as #2 or #roll-out.
const inPlayground = new URLSearchParams(location.search).has('playground');
const game = new Game({ view, loop, ...(inPlayground ? { levels: [playground] } : { levels, chapters }) });
const wanted = location.hash.slice(1);
const index = game.levels.findIndex(({ id }, i) => id === wanted || String(i + 1) === wanted);
game.load(Math.max(index, 0));
view.renderer.setAnimationLoop((now) => loop.frame(now));

// For the browser console and automated checks.
if (import.meta.env.DEV) window.game = game;
