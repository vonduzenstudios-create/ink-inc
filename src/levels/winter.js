import { ICE, SNOW, STONE } from '../art/palette.js';
import { land } from './land.js';

/*
 * Shapes that the snow levels share.
 */

/** Points along a smooth hillside from one place to another, level at both ends. The first one is left out. */
export const hillside = (x1, y1, x2, y2, n = 10) =>
  Array.from({ length: n }, (_, i) => (i + 1) / n).map((t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * (1 - Math.cos(Math.PI * t)) / 2]);

/** Snowy ground as one solid, as in land.js. */
export const snowfield = (line, depth) => ({ color: SNOW, points: land(line, depth) });

/** A layer of ice on top of a line of points from left to right. */
export const iced = (line, thick = 1.1) => ({
  color: ICE,
  ice: true,
  points: [...line.map(([x, y]) => ({ x, y: y - thick })), ...line.map(([x, y]) => ({ x, y })).reverse()],
});

/** A block of stone stuck to the page, from its lower left corner. */
export const stuck = (x, y, w, h, more = {}) => ({ color: STONE, superglue: true, points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }], ...more });

/** A small snowball to start with. */
export const snowball = (x, y, r = 0.5, more = {}) => ({ x, y: y + r, r, kind: 'snow', ...more });

/** A block of ice, w wide and h high, that hangs from something at height y by a narrow neck. Cut through that and it falls. */
export const icicle = (x, y, w, h, { neck = 1.2 } = {}) => {
  const top = y - neck;
  return {
    color: ICE,
    ice: true,
    points: [
      { x: x - w / 2, y: top - h }, { x: x + w / 2, y: top - h }, { x: x + w / 2, y: top - 0.35 }, { x: x + 0.45, y: top },
      { x: x + 0.45, y }, { x: x - 0.45, y }, { x: x - 0.45, y: top }, { x: x - w / 2, y: top - 0.35 },
    ],
  };
};
