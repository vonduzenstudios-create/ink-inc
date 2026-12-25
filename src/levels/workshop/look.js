import { APPLE, DOOR, GRASS } from '../../art/palette.js';

/*
 * What the pages of Santa’s workshop have in common. They are indoors, so it doesn’t snow.
 */

export const BLUE = 0x4f8fd8;
export const PINK = 0xff8fc0;

/** Wrapping paper and ribbons that go together. */
export const PAPERS = [{ color: APPLE, ribbon: DOOR }, { color: BLUE, ribbon: 0xffffff }, { color: GRASS, ribbon: APPLE }, { color: PINK, ribbon: APPLE }, { color: DOOR, ribbon: BLUE }];

/** A present of w by h that stands with the middle of its foot at (x, y). */
export const gift = (x, y, i = 0, { w = 1, h = w, ...more } = {}) => ({ x, y: y + h / 2, w, h, gift: true, ...PAPERS[i % PAPERS.length], ...more });

/** The holiday look with strings of lights through nails at [x, y]. */
export const indoors = (...lights) => ({ holiday: { lights } });

/** Bolts of colored lights from one side to the other, with a nail every few metres. */
export const lightsAcross = (left, right, y, apart = 7) => {
  const count = Math.max(1, Math.round((right - left) / apart));
  return Array.from({ length: count + 1 }, (_, i) => [left + ((right - left) * i) / count, y + (i % 2 ? 0.7 : 0)]);
};
