import { tickLines } from './art/lines.js';
import { Loop } from './core/loop.js';
import { loadPhysics } from './core/physics.js';
import { View } from './core/view.js';
import { Game } from './game/game.js';
import { chapters, levels } from './levels/index.js';
import { foldedPage } from './levels/foldedPage.js';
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
// ?fold opens a page of its own to try out folding. ?make opens the level maker, and ?play#... a page that was made there.
const asked = new URLSearchParams(location.search);
const extra = asked.has('playground') ? playground : asked.has('fold') ? foldedPage : null;
let game;
if (asked.has('make') || asked.has('play')) {
  const { openOwnPages } = await import('./maker/index.js');
  game = await openOwnPages({ view, loop, isVisit: asked.has('play') });
} else {
  game = new Game({ view, loop, ...(extra ? { levels: [extra] } : { levels, chapters, hasMenu: true }) });
  const wanted = location.hash.slice(1);
  const index = game.levels.findIndex(({ id }, i) => id === wanted || String(i + 1) === wanted);
  game.load(Math.max(index, 0));
  if (index < 0) game.menu?.open(); // an address with a level goes straight there
}
view.renderer.setAnimationLoop((now) => loop.frame(now));

// For the browser console and automated checks.
if (import.meta.env.DEV) window.game = game;
