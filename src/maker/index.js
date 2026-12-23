import { Game } from '../game/game.js';
import { readLink } from './link.js';
import { Maker } from './maker.js';
import { levelOf, STARTERS } from './page.js';
import { Shelf } from './shelf.js';
import { Visit } from './visit.js';

/**
 * Pages that players make. `?make` opens the maker with the page that was made last, `?make#...` with a
 * copy of the page in a link, and `?play#...` plays the page in a link. Gives the game that is running then.
 */
export async function openOwnPages({ view, loop, isVisit }) {
  const code = location.hash.slice(1);
  let page = null;
  let problem = null;
  if (code) {
    try {
      page = await readLink(code);
    } catch (error) {
      console.warn(error);
      problem = 'That link is broken or cut off, so its page could not be opened. Here is the level maker instead.';
    }
  }
  const run = (first) => new Game({ view, loop, levels: [levelOf(first)], isOwn: true });
  if (isVisit && page) {
    const game = run(page);
    new Visit({ game, page });
    return game;
  }
  // The page is on the shelf from now on. Loading this address again shouldn't make another copy.
  if (code || isVisit) history.replaceState(null, '', `${location.pathname}?make`);
  const shelf = new Shelf();
  const opened = page ?? shelf.last;
  const game = run(opened ?? STARTERS[0]);
  new Maker({ game, shelf, page: opened, isCopy: Boolean(page), problem });
  return game;
}
