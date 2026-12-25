import { broadside } from './broadside.js';
import { deepBreath } from './deepBreath.js';
import { setSail } from './setSail.js';
import { tharSheBlows } from './tharSheBlows.js';

/** Ships, whales, cannons and what lies at the bottom of the sea. */
export const oceanAdventure = {
  name: 'Ocean adventure',
  note: 'Pirates, whales and sunken treasure',
  mixed: true,
  levels: [setSail, deepBreath, broadside, tharSheBlows],
};
