import { cleanLook } from './items.js';

/**
 * The look of whoever is on the page now: {slot: item id}, see items.js. That is the player, or the
 * one in the replay that is shown. It is shared, like the settings in art/page.js, so that every way
 * to die draws the same figure without being told about it.
 */
let look = {};

export const worn = () => look;

export function wear(next) {
  look = cleanLook(next);
}
