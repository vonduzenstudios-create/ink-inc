import { broadside } from './broadside.js';
import { deepBreath } from './deepBreath.js';
import { humanCannonball } from './humanCannonball.js';
import { insideTheWhale } from './insideTheWhale.js';
import { kraken } from './kraken.js';
import { roughSeas } from './roughSeas.js';
import { setSail } from './setSail.js';
import { shipwreck } from './shipwreck.js';
import { tharSheBlows } from './tharSheBlows.js';
import { xMarksTheSpot } from './xMarksTheSpot.js';

/** Ships, whales, cannons and what lies at the bottom of the sea. */
export const oceanAdventure = {
  name: 'Ocean adventure',
  note: 'Pirates, whales and sunken treasure',
  mixed: true,
  levels: [setSail, deepBreath, broadside, tharSheBlows, roughSeas, shipwreck, humanCannonball, insideTheWhale, kraken, xMarksTheSpot],
};
