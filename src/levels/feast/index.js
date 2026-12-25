import { fallingLeaf } from './fallingLeaf.js';
import { paradeDay } from './paradeDay.js';
import { popcorn } from './popcorn.js';
import { turkeyRodeo } from './turkeyRodeo.js';
import { turkeyTrot } from './turkeyTrot.js';

export const feast = {
  name: 'Thanksgiving feast',
  note: 'Turkeys to herd, corn to pop and gravy to sail on',
  mixed: true,
  levels: [turkeyTrot, turkeyRodeo, popcorn, fallingLeaf, paradeDay],
};
