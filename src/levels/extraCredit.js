import { appleMine } from './appleMine.js';
import { appleRegatta } from './appleRegatta.js';
import { chainReaction } from './chainReaction.js';
import { islandHopping } from './islandHopping.js';
import { marbleMaze } from './marbleMaze.js';
import { oldSchool } from './oldSchool.js';
import { pencilCase } from './pencilCase.js';
import { specialDelivery } from './specialDelivery.js';
import { stormTheCastle } from './stormTheCastle.js';
import { waterworks } from './waterworks.js';

/**
 * The chapters after the last one: big pages that each hold several problems, for which there is every tool.
 * There are bookmarks along the way, so that a death doesn't cost the whole page.
 */
export const extraCredit = [
  { name: 'Extra credit', note: 'Big pages with many problems', mixed: true, levels: [specialDelivery, stormTheCastle, waterworks, chainReaction, appleRegatta] },
  { name: 'More extra credit', note: 'Explore, come back, and make do with fewer tools', mixed: true, levels: [oldSchool, appleMine, islandHopping, marbleMaze, pencilCase] },
];
