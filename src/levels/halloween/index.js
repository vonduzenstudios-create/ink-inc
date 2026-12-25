import { batCountry } from './batCountry.js';
import { boo } from './boo.js';
import { graveyardShift } from './graveyardShift.js';
import { hauntedHouse } from './hauntedHouse.js';
import { itsAlive } from './itsAlive.js';
import { lightsOut } from './lightsOut.js';
import { pumpkinSmash } from './pumpkinSmash.js';
import { punkinChunkin } from './punkinChunkin.js';
import { runForIt } from './runForIt.js';
import { spider } from './spider.js';

/** The pages of Halloween horror. */
export const halloweenHorror = {
  name: 'Halloween horror',
  note: 'Ghosts, graves and pumpkins',
  mixed: true,
  levels: [pumpkinSmash, boo, lightsOut, graveyardShift, itsAlive, spider, punkinChunkin, runForIt, batCountry, hauntedHouse],
};
