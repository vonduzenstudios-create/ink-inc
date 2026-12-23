import { CLOUD } from '../art/palette.js';

/** The outline of a rectangle, counter-clockwise, from its left, bottom, right and top. */
export const box = (left, bottom, right, top) => [
  { x: left, y: bottom },
  { x: right, y: bottom },
  { x: right, y: top },
  { x: left, y: top },
];

/** Clouds in the usual colour, each given as [x, y, scale]. */
export const clouds = (...list) => list.map(([x, y, scale]) => ({ x, y, scale, color: CLOUD }));

/** A bed of thorns on flat ground at height y, a little short of the walls on both sides. */
export const thornsBetween = (left, right, y, height = 1) => ({ points: [{ x: left + 0.1, y }, { x: right - 0.1, y }], height });
