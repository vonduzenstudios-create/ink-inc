import { box } from '../shapes.js';

/*
 * What the pages of Halloween horror are built from. How they look is in src/art/themes/halloween.js.
 */

export const PUMPKIN = 0xf08a24;
export const CRYPT = 0x9d97ba;
export const TIMBER = 0x8f78c2;
export const MOLD = 0x7fa86a;
const DIP = 0.12;

/** A pumpkin that lies on y and bursts when it is hit. One with a `lock` has to burst to open the gates of that color. */
export const pumpkin = (x, y, r, { smash = 6.5, ...more } = {}) => ({ x, y: y + r + 0.01, r, kind: 'pumpkin', smash, ...more });

/** Points for a yard: a shallow dip around x, in which a pumpkin stays where it is. */
export const dip = (x, y, half = 0.7) => [[x - half, y], [x, y - DIP], [x + half, y]];

/** A wall or floor of an old house that hangs on the page by superglue. */
export const wall = (left, bottom, right, top, color = TIMBER) => ({ color, superglue: true, points: box(left, bottom, right, top) });

/** A shelf with a dip in the middle of its top, for something round. */
export const tray = (left, bottom, right, top, x, color = TIMBER) => ({
  color, superglue: true,
  points: [{ x: left, y: bottom }, { x: right, y: bottom }, { x: right, y: top }, ...dip(x, top).reverse().map(([px, py]) => ({ x: px, y: py })), { x: left, y: top }],
});

/** A tombstone that stands on y and can fall over. */
export const tombstone = (x, y, w, h, density = 30) => ({ x, y: y + h / 2, w, h, density, color: CRYPT, costume: 'tombstone', friction: 1.4 });

export const haunted = (look = {}) => ({ name: 'halloween', ...look });
