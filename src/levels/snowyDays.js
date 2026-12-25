import { avalanche } from './avalanche.js';
import { carrotNose } from './carrotNose.js';
import { firstSnow } from './firstSnow.js';
import { icicles } from './icicles.js';
import { lookBehindYou } from './lookBehindYou.js';
import { skiJump } from './skiJump.js';
import { sledRun } from './sledRun.js';
import { snowedIn } from './snowedIn.js';
import { snowFort } from './snowFort.js';
import { snuffedOut } from './snuffedOut.js';

/** Winter pages: snowballs that grow, ice to slide on, and a lot of snow that comes down. */
export const snowyDays = { name: 'Snow day', note: 'Happy holidays! Snowballs grow as they roll', mixed: true, levels: [firstSnow, skiJump, carrotNose, icicles, sledRun, snowFort, snuffedOut, lookBehindYou, avalanche, snowedIn] };
