import { wear } from '../looks/worn.js';
import { points } from '../scores/text.js';
import { Catalog, STAR } from './catalog.js';
import { Wallet } from './wallet.js';

/**
 * Good boy points and what they buy. Nothing in here can reach the level, the score or the physics.
 * @param isShown whether the player themselves is on the page, and not someone in a replay
 * @param onBests called when best scores came back from a copy
 */
export function createCatalog({ levels, progress, isShown, onBests }) {
  const getBests = () => Object.fromEntries(levels.map(({ id }) => [id, progress.best(id)]).filter(([, best]) => best !== null));
  const wallet = new Wallet({
    onChange: () => {
      if (isShown()) wear(wallet.look);
      catalog.update();
    },
  });
  const catalog = new Catalog({
    wallet,
    getBests,
    onBests(bests) {
      for (const [id, best] of Object.entries(bests)) progress.record(id, best);
      onBests();
    },
  });
  wallet.payBests(getBests());

  const slip = document.createElement('button');
  slip.type = 'button';
  slip.className = 'points-slip';
  slip.addEventListener('click', () => catalog.open());

  return {
    open: () => catalog.open(),
    /** Put the player's own look back on the page. */
    dress: () => wear(wallet.look),
    /** Pay for a finished run, and say so in this part of the page. */
    finish(parent, level) {
      const earned = wallet.finish(level.id, progress.best(level.id));
      slip.innerHTML = `${STAR}<b>+${points(earned)}</b> good boy points <u>Spend ${points(wallet.balance)}</u>`;
      parent.replaceChildren(slip);
    },
  };
}
