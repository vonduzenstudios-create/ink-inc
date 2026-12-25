import { APPLE, DOOR, GRASS, STONE } from '../art/palette.js';

/*
 * Things to knock over, spill and blow up, which several levels use.
 */

const BLUE = 0x4f8fd8;

/** Cans stacked up to a point: each row has one less than the row below it. */
export const cans = (x, y, rows, w = 0.6, h = 0.95) =>
  Array.from({ length: rows }, (_, row) =>
    Array.from({ length: rows - row }, (_, i) => ({
      x: x + (i - (rows - row - 1) / 2) * (w + 0.16), y: y + (row + 0.5) * h, w, h, density: 6, color: [APPLE, BLUE, GRASS][(row + i) % 3], can: true,
    }))).flat();

/** One domino that stands at x. */
export const domino = (x, h, i = 0, thick = 0.2, density = 26) => ({ x, y: h / 2, w: h * thick, h, density, color: [DOOR, BLUE, APPLE, GRASS, STONE][i % 5], pips: [(i * 5 + 1) % 7, (i * 3 + 4) % 7] });

/** Dominoes that get taller, by default from right to left, so a nudge to the smallest one brings down the largest. */
export const dominoes = (x, count, { first = 1.1, way = -1, from = 0, density = 26, thick = 0.2 } = {}) => {
  let at = x;
  return Array.from({ length: count }, (_, i) => {
    const h = first * 1.13 ** i;
    const one = domino(at, h, i + from, thick, density);
    at += way * h * 0.55;
    return one;
  });
};

/** A tower of toy bricks, two flat ones across every pair that stands. */
export const tower = (x, floors) =>
  Array.from({ length: floors }, (_, i) => [
    { x: x - 0.7, y: i * 1.3 + 0.5, w: 0.5, h: 1, density: 24, color: APPLE, burns: true },
    { x: x + 0.7, y: i * 1.3 + 0.5, w: 0.5, h: 1, density: 24, color: BLUE, burns: true },
    { x, y: i * 1.3 + 1.15, w: 2.1, h: 0.3, density: 24, color: DOOR, burns: true },
  ]).flat();

export const CANDY = [APPLE, DOOR, BLUE, GRASS, 0xff8fc0, STONE];

/** A heap of small light balls in rows, from the lower left corner of the room for them. */
export const heap = (x, y, columns, rows, r = 0.45, colors = CANDY) =>
  Array.from({ length: columns * rows }, (_, i) => {
    const row = Math.floor(i / columns);
    return { x: x + r + (i % columns) * r * 2.02 + (row % 2) * r * 0.5, y: y + r + row * r * 1.98, r, kind: 'gumball', color: colors[(i * 7 + row * 3) % colors.length] };
  });

/** A firecracker that stands on the ground at (x, y). One that a fuse gets tied to must be heavy, or the fuse drags it away. */
export const cracker = (x, y, { bang = 1, h = 0.8, color = APPLE, density = 14 } = {}) => ({ x, y: y + h / 2, w: h * 0.42, h, density, color, bang });

/** A rocket with its middle at (x, y). It points up, or `angle` to the left of that in radians. */
export const rocket = (x, y, { bang = 1, h = 1.3, color = APPLE, angle = 0 } = {}) => ({ x, y, w: h * 0.32, h, density: 14, color, bang, rocket: true, angle });

/** Bricks stacked up as a wall, with every other row shifted by half a brick. */
export const bricks = (x, y, columns, rows, { w = 1.2, h = 0.6, density = 40, colors = [APPLE, 0xd98a5a], ...look } = {}) =>
  Array.from({ length: rows }, (_, row) => {
    const top = y + (row + 0.5) * h;
    const whole = (cx, width, i) => ({ x: cx, y: top, w: width, h, density, color: colors[(i + row) % colors.length], ...look });
    if (row % 2 === 0) return Array.from({ length: columns }, (_, i) => whole(x + (i + 0.5) * w, w, i));
    return [whole(x + w / 4, w / 2, 0), ...Array.from({ length: columns - 1 }, (_, i) => whole(x + (i + 1) * w, w, i + 1)), whole(x + columns * w - w / 4, w / 2, columns)];
  }).flat();
