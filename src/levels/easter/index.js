import { aprilShowers } from './aprilShowers.js';
import { chocolateFactory } from './chocolateFactory.js';
import { downTheRabbitHole } from './downTheRabbitHole.js';
import { eggRoll } from './eggRoll.js';
import { handleWithCare } from './handleWithCare.js';
import { humptyDumpty } from './humptyDumpty.js';
import { leapsAndBounds } from './leapsAndBounds.js';
import { theEggHunt } from './theEggHunt.js';
import { theGoldenEgg } from './theGoldenEgg.js';
import { trueColors } from './trueColors.js';

/** The pages of Easter egg hunt. */
export const eggHunt = {
  name: 'Easter egg hunt',
  note: 'Hidden eggs, raw eggs and rabbit holes',
  mixed: true,
  levels: [theEggHunt, handleWithCare, downTheRabbitHole, trueColors, aprilShowers, eggRoll, humptyDumpty, leapsAndBounds, chocolateFactory, theGoldenEgg],
};
