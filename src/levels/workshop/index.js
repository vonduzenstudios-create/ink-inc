import { allAboard } from './allAboard.js';
import { assemblyLine } from './assemblyLine.js';
import { loadTheSleigh } from './loadTheSleigh.js';
import { naughtyOrNice } from './naughtyOrNice.js';
import { nightShift } from './nightShift.js';
import { paintShop } from './paintShop.js';
import { qualityControl } from './qualityControl.js';
import { returnsDepartment } from './returnsDepartment.js';
import { runawayWagon } from './runawayWagon.js';
import { sortingOffice } from './sortingOffice.js';

/** Ten pages of toy machines: conveyor belts, trains, scales and presents that have to end up in the right sack. */
export const workshop = {
  name: 'Santa’s workshop',
  note: 'Belts, trains and presents to deliver',
  mixed: true,
  levels: [assemblyLine, allAboard, sortingOffice, returnsDepartment, qualityControl, nightShift, naughtyOrNice, runawayWagon, paintShop, loadTheSleigh],
};
