import { WOOD } from '../../art/palette.js';
import { box, yard } from '../shapes.js';

/*
 * What the ocean levels are built from.
 */

export const SAND = 0xe3b765;
export const REEF = 0x8a93c9;
export const PLANK = [0xb87a3d, 0xd09a5a];
export const GEMS = [0xe5484d, 0x3f9d4a, 0x4f8fd8, 0x9a5fd0];

/** The sea bed and the shores as one solid, as in shapes.js. */
export const coast = (profile, sky) => ({ ...yard(profile, sky), color: SAND });

/** Something that hangs on the page by superglue, by its left, bottom, right and top. */
export const reef = (left, bottom, right, top, color = REEF) => ({ color, superglue: true, points: box(left, bottom, right, top) });

/** The same out of wood, such as the deck of a wreck or a pier. */
export const plank = (left, bottom, right, top) => reef(left, bottom, right, top, WOOD);

/** A jewel that lies on y. Water carries nothing this heavy. */
export const gem = (x, y, i = 0, r = 0.5) => ({ x, y: y + r + 0.01, r, treasure: 'gem', color: GEMS[i % GEMS.length], density: 55 });

/** Part of a wreck that is too tough to erase. */
export const hull = (left, bottom, right, top) => ({ color: WOOD, permanent: true, points: box(left, bottom, right, top) });

/** A cannon that is wide enough for the player, on the ground at y, with its back at x. */
export const mortar = (x, y, angle, power) => ({ x, y: y + 1.3, angle, power, bore: 2, long: 2.4 });

const LONG = 2.6;

/** A cannon on the ground at y, with (x, y) under its back wheel, and where a ball in it lies. */
export function gun(x, y, angle, { power = 20, bore = 1.1, r = 0.45, long = LONG } = {}) {
  const at = { x, y: y + 0.85 };
  const along = r + 0.02;
  const low = -(bore / 2 - r);
  return {
    cannon: { ...at, angle, power, bore, long },
    ball: { x: at.x + Math.cos(angle) * along - Math.sin(angle) * low, y: at.y + Math.sin(angle) * along + Math.cos(angle) * low, r, kind: 'cannonball' },
  };
}
