import { GRASS, PINE, WOOD } from '../art/palette.js';
import { box, land } from './land.js';

/*
 * What the levels in the living room have in common. The player is as small there as a mouse.
 */

export { PINE };
export const GINGER = 0xb5713a;
export const SUGAR = 0xfff6f0;
export const GOLD = 0xf2b632;
export const GLASS = [0xe5484d, 0x4f8fd8, GOLD, 0x9a5fd0, 0xff8fc0, GRASS];

/** The wooden floor along a line of [x, y] points, with a wall on both sides. */
export const room = (line, sky, bottom) => ({ color: WOOD, points: land(line, { sky, bottom }) });

/** A branch of the tree from one x to another, with its top at y. It is stuck to the page. */
export const branch = (left, right, y, thick = 0.6) => ({ color: PINE, superglue: true, points: box(left, y - thick, right - left, thick) });

/** A solid that is stuck to the page, by its left, bottom, right and top. */
export const stuck = (left, bottom, right, top, color = 0x9a8fd0) => ({ color, superglue: true, points: box(left, bottom, right - left, top - bottom) });

/** A branch that slopes from one end to the other. */
export const slope = (left, high, right, low, thick = 0.6) => ({ color: PINE, superglue: true, points: [{ x: left, y: high - thick }, { x: right, y: low - thick }, { x: right, y: low }, { x: left, y: high }] });

/** Glass ornaments of the same size from a list of [x, y], where y is what they lie on. */
export const baubles = (list, r) => list.map(([x, y], i) => ({ x, y: y + r + 0.01, r, bauble: true, color: GLASS[i % GLASS.length] }));
