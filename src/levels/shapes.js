import { GRASS, STONE } from '../art/palette.js';

/** A box of ground between two corners, counter-clockwise as `solids` need it. */
export const box = (left, bottom, right, top) => [
  { x: left, y: bottom },
  { x: right, y: bottom },
  { x: right, y: top },
  { x: left, y: top },
];

/** A block of stone that hangs on the page by superglue, so it looks purple. */
export const glued = (left, bottom, right, top) => ({ color: STONE, superglue: true, points: box(left, bottom, right, top) });

/**
 * The ground of a whole page, from its surface as [[x, y], ...] from left to right. It goes down to `bottom`,
 * and walls stand at both ends up to `sky`.
 */
export const land = (surface, { bottom, sky, color = GRASS }) => {
  const [first, last] = [surface[0], surface.at(-1)];
  return {
    color,
    points: [
      { x: first[0] - 7, y: bottom },
      { x: last[0] + 7, y: bottom },
      { x: last[0] + 7, y: sky },
      { x: last[0], y: sky },
      ...[...surface].reverse().map(([x, y]) => ({ x, y })),
      { x: first[0], y: sky },
      { x: first[0] - 7, y: sky },
    ],
  };
};

/** Thorns along a flat piece of ground. */
export const thornsOn = (left, right, y, height = 1) => ({ points: [{ x: left + 0.1, y }, { x: right - 0.1, y }], height });
