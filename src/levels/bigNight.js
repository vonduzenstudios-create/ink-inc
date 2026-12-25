import { theBigNight } from './theBigNight.js';
import { christmasMarket } from './christmasMarket.js';
import { clockTower } from './clockTower.js';
import { gingerbreadLane } from './gingerbreadLane.js';
import { hotCocoa } from './hotCocoa.js';
import { midnightMachine } from './midnightMachine.js';
import { runawaySleigh } from './runawaySleigh.js';
import { saveChristmas } from './saveChristmas.js';
import { silentNight } from './silentNight.js';
import { snowGlobe } from './snowGlobe.js';

/** The last of the holiday chapters: big pages and big shows, which mix everything. */
export const bigNight = { name: 'The big night', note: 'Big pages and big shows', mixed: true, levels: [silentNight, hotCocoa, snowGlobe, gingerbreadLane, midnightMachine, clockTower, runawaySleigh, christmasMarket, saveChristmas, theBigNight] };
