import { APPLE, DOOR, ICE } from '../../art/palette.js';
import { box } from '../shapes.js';
import { cracker } from '../toys.js';

/*
 * What the rooftops of Christmas Eve are built from.
 */

export const BRICK = 0xd0705c;
export const SLATE = 0x7f8fc4;
export const PLASTER = 0xe0b070;
export const WRAPS = [APPLE, 0x4f8fd8, 0x3f9d4a, 0xff8fc0, 0xb06fd8];
const RIBBONS = [DOOR, 0xffffff, APPLE, DOOR, 0xffffff];

/** A wrapped present that stands on y, in the i-th wrapping paper. */
export const present = (x, y, i = 0, { r = 0.5, ...more } = {}) => ({ x, y: y + r + 0.01, r, gift: true, color: WRAPS[i % 5], ribbon: RIBBONS[i % 5], ...more });

/** A brick wall that hangs on the page by superglue. */
export const wall = (left, bottom, right, top, color = BRICK) => ({ color, superglue: true, points: box(left, bottom, right, top) });

/** The two sides of a chimney around a flue from x to x + w. Its right side can reach higher, to catch what slides in. */
export const chimney = (x, w, bottom, top, { thick = 0.5, back = 0 } = {}) => [wall(x - thick, bottom, x, top), wall(x + w, bottom, x + w + thick, top + back)];

/** Rows of windows on a house, in columns at the given places. Every third one or so is dark. */
export const windows = (columns, rows, size = {}) => rows.flatMap((y, k) => columns.map((x, i) => ({ x, y, w: 1.1, h: 1.4, dark: (i * 2 + k * 5) % 3 === 1, ...size })));

/** An icicle that hangs from (x, y), w wide and h long. */
export const icicle = (x, y, w, h) => ({ color: ICE, points: [{ x: x - w / 2, y }, { x: x - w * 0.3, y: y - h * 0.45 }, { x, y: y - h }, { x: x + w * 0.3, y: y - h * 0.45 }, { x: x + w / 2, y }] });

/** Snow, a night sky, a moon and strings of lights. */
export const eve = (moon, lights = [], snow = 0.35) => ({ snow, night: 0.55, moon: { x: moon[0], y: moon[1], r: moon[2] ?? 1.6 }, lights });

const TILT = 0.96; // radians from level
const TUBE = { w: 1.16, long: 3, thick: 0.45 };

/**
 * A chimney that leans over, with a firecracker at its bottom and a present on that. `way` is 1 if it
 * points to the right. The present lands about 10.5 m further on and 4 m lower.
 */
export function mortar(x, y, way, i, more) {
  const at = (along, across) => ({ x: x + way * (along * Math.cos(TILT) - across * Math.sin(TILT)), y: y + along * Math.sin(TILT) + across * Math.cos(TILT) });
  const plank = (a, b, from, to) => {
    const points = [at(from, a), at(to, a), at(to, b), at(from, b)];
    return { color: BRICK, superglue: true, points: way > 0 ? points : points.reverse() };
  };
  const { w, long, thick } = TUBE;
  const bottom = at(0.46, 0);
  const load = at(1.36, 0);
  return {
    solids: [plank(-w / 2 - thick, -w / 2, 0, long), plank(w / 2, w / 2 + thick, 0.75, long), plank(-w / 2 - thick, w / 2 - 0.3, -thick, 0)],
    cracker: { ...cracker(bottom.x, bottom.y, { bang: 2.4, h: 0.85, density: 150 }), y: bottom.y, angle: way * (TILT - Math.PI / 2) },
    present: { ...present(load.x, load.y, i, { r: 0.42, ...more }), y: load.y },
  };
}
