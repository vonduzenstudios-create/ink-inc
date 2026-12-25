import { balloonSleigh } from './balloonSleigh.js';
import { bigHouse } from './bigHouse.js';
import { cannon } from './cannon.js';
import { crookedChimney } from './crookedChimney.js';
import { firstStop } from './firstStop.js';
import { hotAir } from './hotAir.js';
import { icicleLevel } from './icicle.js';
import { lastStop } from './lastStop.js';
import { sleighRide } from './sleighRide.js';
import { warmWelcome } from './warmWelcome.js';

/** The night before Christmas, up on the roofs. */
export const rooftops = {
  name: 'Christmas Eve rooftops',
  note: 'Presents down chimneys, before anyone wakes up',
  mixed: true,
  levels: [firstStop, icicleLevel, warmWelcome, sleighRide, cannon, hotAir, crookedChimney, balloonSleigh, bigHouse, lastStop],
};
