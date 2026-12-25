import { cornMaze } from './cornMaze.js';
import { fallingLeaf } from './fallingLeaf.js';
import { gravyBoat } from './gravyBoat.js';
import { hornOfPlenty } from './hornOfPlenty.js';
import { paradeDay } from './paradeDay.js';
import { popcorn } from './popcorn.js';
import { pumpkinPie } from './pumpkinPie.js';
import { thanksgivingDinner } from './thanksgivingDinner.js';
import { turkeyRodeo } from './turkeyRodeo.js';
import { turkeyTrot } from './turkeyTrot.js';

/** Turkeys to herd and to ride, popcorn, gravy and a parade. The pieces are in src/core: turkey.js, corn.js and ride.js. */
export const thanksgivingFeast = {
  name: 'Thanksgiving feast',
  note: 'Turkeys to herd, corn to pop and gravy to sail on',
  mixed: true,
  levels: [turkeyTrot, gravyBoat, popcorn, pumpkinPie, turkeyRodeo, hornOfPlenty, fallingLeaf, cornMaze, paradeDay, thanksgivingDinner],
};
