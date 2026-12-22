import { cleanLook } from './items.js';

/**
 * The look of whoever is playing on the page now: {slot: item id}, see items.js. That is the player,
 * or the one in the replay that is shown. A figure that isn't told what to wear wears this, and so do
 * splats. A ghost to race against wears its own (see Ghost).
 */
let look = {};

export const worn = () => look;

export function wear(next) {
  look = cleanLook(next);
}
