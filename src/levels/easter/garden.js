import { GRASS, STONE } from '../../art/palette.js';
import { HOLE } from '../../core/easter/burrow.js';
import { land } from '../land.js';

/*
 * What the pages of the egg hunt are built from.
 */

export const EARTH = 0xb98a5a;
export const SPRING = { name: 'easter' };
/** The same with trees in the background, each as [x, y, size]. */
export const withTrees = (...trees) => ({ ...SPRING, trees: trees.map(([x, y, size]) => ({ x, y, size })) });

/** The ground of a page as one outline, as in land.js. */
export const meadow = (line, { sky = 26, bottom = Math.min(...line.map(([, y]) => y)) - 8 } = {}) => ({ color: GRASS, points: land(line, { sky, bottom }) });

/** The pit for a rabbit hole with its rim at (x, y), as part of a line of ground from left to right. */
export const pit = (x, y) => [[x - HOLE.w / 2, y], [x - HOLE.w / 2, y - HOLE.deep], [x + HOLE.w / 2, y - HOLE.deep], [x + HOLE.w / 2, y]];

/** A layer of earth from left to right with rabbit holes in its top side at the given places. */
export const layer = (left, right, top, bottom, holes = [], color = EARTH) => ({
  color, superglue: true,
  points: [[left, bottom], [right, bottom], [right, top], ...[...holes].sort((a, b) => b - a).flatMap((x) => pit(x, top).reverse()), [left, top]].map(([x, y]) => ({ x, y })),
});

/** A block that is stuck to the page, from its left, bottom, right and top. */
export const stuck = (left, bottom, right, top, more = {}) => ({ color: STONE, superglue: true, points: [[left, bottom], [right, bottom], [right, top], [left, top]].map(([x, y]) => ({ x, y })), ...more });

/** Any outline stuck to the page, counter-clockwise. */
export const shape = (points, more = {}) => ({ color: STONE, superglue: true, points: points.map(([x, y]) => ({ x, y })), ...more });

/** An egg that lies on y. */
export const egg = (x, y, more = {}) => {
  const { r = 0.45 } = more;
  return { x, y: y + r + 0.01, r, egg: true, ...more };
};

/** A hollow for dye in a line of ground: how it goes down and up again between two places. */
export const DIP = 0.8;
export const hollow = (left, right, y = 0) => [[left, y], [left + 1.3, y - DIP], [right - 1.3, y - DIP], [right, y]];
export const vat = (left, right, dye, y = 0) => ({ x: left + 0.4, y: y - DIP, w: right - left - 0.8, h: 0.56, dye });

/** A basket sunk into the ground for just one egg, and the pit for it. */
const NEST = { w: 1.15, h: 0.95, half: 0.96 }; // so tight that nobody gets stuck beside the egg
export const sunk = (x, dye, y = 0) => ({ x, y: y - NEST.h, w: NEST.w, h: NEST.h, dye });
export const slot = (x, y = 0) => [[x - NEST.half, y], [x - NEST.half, y - NEST.h], [x + NEST.half, y - NEST.h], [x + NEST.half, y]];
