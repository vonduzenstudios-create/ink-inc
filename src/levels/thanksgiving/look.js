import { clouds } from '../shapes.js';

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

export const GRAVY = 0x9a6234;

const theme = (settings) => ({ theme: { name: 'thanksgiving', ...settings } });

/** Out in the fall, with clouds at [x, y, scale]. */
export const outside = (...list) => ({ clouds: clouds(list), ...theme({}) });

/** In the house: no grass, no wind with leaves in it. */
export const indoors = (settings) => theme({ indoors: true, bare: true, ...settings });
