import { appleRegatta } from './appleRegatta.js';
import { chainReaction } from './chainReaction.js';
import { specialDelivery } from './specialDelivery.js';
import { stormTheCastle } from './stormTheCastle.js';
import { waterworks } from './waterworks.js';

/**
 * The chapters after the last one: big pages that each hold several problems, for which there is every tool.
 * There are bookmarks along the way, so that a death doesn't cost the whole page.
 */
export const extraCredit = [
  { name: 'Extra credit', note: 'Big pages with many problems', mixed: true, levels: [specialDelivery, stormTheCastle, waterworks, chainReaction, appleRegatta] },
];
