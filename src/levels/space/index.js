import { aroundTheWorld } from './aroundTheWorld.js';
import { craterGolf } from './craterGolf.js';
import { eventHorizon } from './eventHorizon.js';
import { liftoff } from './liftoff.js';
import { meteorShower } from './meteorShower.js';
import { oneSmallStep } from './oneSmallStep.js';
import { smallWorld } from './smallWorld.js';
import { theLongWayHome } from './theLongWayHome.js';
import { weightless } from './weightless.js';
import { whichWayIsUp } from './whichWayIsUp.js';

/** The pages of Outer space: off from Earth, over the moon and some smaller places, and back. */
export const outerSpace = {
  name: 'Outer space',
  mixed: true,
  levels: [liftoff, oneSmallStep, craterGolf, smallWorld, meteorShower, whichWayIsUp, aroundTheWorld, weightless, eventHorizon, theLongWayHome],
};
