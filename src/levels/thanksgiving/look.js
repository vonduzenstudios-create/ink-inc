import { APPLE, GRASS, STEEL, STONE, WOOD } from '../../art/palette.js';
import { clouds, glued, yard } from '../shapes.js';

/*
 * What the pages of the Thanksgiving feast have in common.
 */

export const CRUST = 0xd98a3d;
export const PUMPKIN = 0xf08a32;
export const GOURD = 0xe0b53a;
export const PLUM = 0x9a4f9c;
export const LEAVES = [0xf08a32, 0xe5484d, 0xf2b632, 0xb5703c];


/** A live turkey that stands at x on ground at y. */
export const turkey = (x, y = 0, more = {}) => ({ x, y: y + 0.66, r: 0.65, turkey: true, ...more });

/** Kernels of corn in rows, in a pot that is w wide, from the lower left corner. */
export const kernels = (x, y, w, count, r = 0.27) => {
  const columns = Math.floor((w - 0.1) / (r * 2.06));
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    return { x: x + 0.05 + r + (i % columns) * r * 2.06 + (row % 2) * r * 0.4, y: y + r + 0.01 + row * r * 2.02, r, kind: 'corn' };
  });
};


/** The ground like `yard`: golden fields out in the fall, and a red tablecloth in the house. */
export const field = (profile, sky) => ({ ...yard(profile, sky), color: 0xc9922f });
export const cloth = (profile, sky) => ({ ...yard(profile, sky), color: 0xc9503f });

const theme = (settings) => ({ theme: { name: 'thanksgiving', ...settings } });

/** Out in the fall, with clouds at [x, y, scale]. */
export const outside = (...list) => ({ clouds: clouds(list), ...theme({}) });

/** In the house: no grass, no wind with leaves in it. */
export const indoors = (settings) => theme({ indoors: true, bare: true, ...settings });

const solid = (color, points) => ({ color, superglue: true, points: points.map(([x, y]) => ({ x, y })) });

/** A slot this wide is too narrow to fall into, but wide enough for a rope. */
const SLOT = 0.42;
const WALL = 0.5;
/** Where the slot beside a pot begins, which leads down to its stove. */
export const slotOf = ({ left }) => left - WALL - SLOT;
/** The bottom of a pot, { left, right, floor }, and its left side up to a height. */
export const pot = ({ left, right, floor }, top) => solid(STEEL, [[left - WALL, floor - 0.4], [right, floor - 0.4], [right, floor], [left, floor], [left, top], [left - WALL, top]]);
/** A lid on that many rows of kernels, thick enough not to turn over as it goes up. */
export const lid = ({ left, right, floor }, rows) => ({ x: (left + right) / 2, y: floor + 0.7 + rows * 0.55, w: right - left - 0.16, h: 1.3, density: 6, color: STEEL, friction: 0.05 });
/** A wall that hangs over the left side of a pot, or its edge would be high enough to jump over from there. */
export const curtain = ({ left }, top, sky) => glued(left + 0.1, top + 1.9, left + 0.6, sky);
/** The cold stove under a pot. */
export const stove = (one, y) => ({ x: (slotOf(one) + one.right) / 2, y, w: one.right - slotOf(one), out: true });

const HORN = {
  low: [[0, 0], [-7, 1.8], [-9.3, 3.6], [-10, 5]],
  high: [[-9.2, 5.2], [-6.6, 4.6], [0, 3.6]],
  outside: [[0, 4.1], [-6.5, 5.2], [-9.3, 6], [-11.6, 7.4], [-10.9, 5], [-10, 3.2], [-7.2, 1.2], [0, -0.55]],
};
const place = (x, y, size) => ([px, py]) => [x + px * size, y + py * size];

/** A horn of plenty with the lower lip of its mouth at (x, y), and purple stone that closes it. */
export const horn = (x, y, size) => {
  const at = place(x, y, size);
  return [{ ...solid(WOOD, [...HORN.low, ...HORN.high, ...HORN.outside].map(at)), permanent: true }, solid(STONE, [[-0.75, 0.24], [-0.1, 0.07], [-0.1, 3.56], [-0.75, 3.64]].map(at))];
};

/** Up to `count` places for round things of radius r in that horn, in rows from its mouth. */
export const inHorn = (x, y, size, count, r) => {
  const ring = [...HORN.low, ...HORN.high].map(place(x, y, size));
  const isIn = (px, py) => ring.every(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length];
    const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    return Math.hypot(ax + (bx - ax) * t - px, ay + (by - ay) * t - py) > r + 0.02;
  }) && ring.reduce((odd, [ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length];
    return ay > py !== by > py && px < ax + ((bx - ax) * (py - ay)) / (by - ay) ? !odd : odd;
  }, false);
  const spots = [];
  for (let px = x - 0.8 * size - r; px > x - 10 * size; px -= r * 2.04) for (let py = y; py < y + 6 * size; py += 0.05) if (isIn(px, py) && spots.every((s) => Math.hypot(s.x - px, s.y - py) > r * 2.03)) spots.push({ x: px, y: py });
  return spots.slice(0, count).map((spot) => ({ ...spot, r }));
};

export const FRUITS = [PUMPKIN, APPLE, PLUM, GRASS, GOURD];

/** A slice of toast that floats, with its middle at (x, y). */
export const toast = (x, y, w = 4, h = 1.5) => ({ x, y, w, h, density: 8, color: CRUST, costume: 'toast' });
