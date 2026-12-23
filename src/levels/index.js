import { airMail } from './airMail.js';
import { balloonDay } from './balloonDay.js';
import { bellRope } from './bellRope.js';
import { boldStrokes } from './boldStrokes.js';
import { bookFort } from './bookFort.js';
import { bunkBeds } from './bunkBeds.js';
import { buriedTreasure } from './buriedTreasure.js';
import { burningPage } from './burningPage.js';
import { cloudNine } from './cloudNine.js';
import { coffeeBreak } from './coffeeBreak.js';
import { craftTime } from './craftTime.js';
import { drawbridge } from './drawbridge.js';
import { fieldDay } from './fieldDay.js';
import { fieldTrip } from './fieldTrip.js';
import { finalExam } from './finalExam.js';
import { fireDrill } from './fireDrill.js';
import { firstStroke } from './firstStroke.js';
import { garageDoor } from './garageDoor.js';
import { gymClass } from './gymClass.js';
import { heavyThoughts } from './heavyThoughts.js';
import { highTide } from './highTide.js';
import { jungleGym } from './jungleGym.js';
import { lidOff } from './lidOff.js';
import { longDivision } from './longDivision.js';
import { looseLeaf } from './looseLeaf.js';
import { marbleRun } from './marbleRun.js';
import { marbleTray } from './marbleTray.js';
import { monkeyBars } from './monkeyBars.js';
import { paintWater } from './paintWater.js';
import { partyFavors } from './partyFavors.js';
import { pinball } from './pinball.js';
import { pullThePlug } from './pullThePlug.js';
import { rainyDay } from './rainyDay.js';
import { recess } from './recess.js';
import { roadTrip } from './roadTrip.js';
import { rollOut } from './rollOut.js';
import { secondDraft } from './secondDraft.js';
import { slowFuse } from './slowFuse.js';
import { softLanding } from './softLanding.js';
import { storageRoom } from './storageRoom.js';
import { swingSet } from './swingSet.js';
import { teachersApple } from './teachersApple.js';
import { timber } from './timber.js';
import { trickShot } from './trickShot.js';
import { windowSeat } from './windowSeat.js';
import { wishingWell } from './wishingWell.js';

/**
 * The levels in the order they are played, in chapters for the table of contents. A chapter starts
 * with levels that turn on its new tool, and goes on with ones where that is just one of the tools so far. The
 * last chapter mixes everything. A level’s number
 * comes from its place here, so don't write numbers anywhere else. Its board hangs on its `id`,
 * so levels can be moved around freely.
 */
export const chapters = [
  { name: 'Pencil and pen', levels: [firstStroke, heavyThoughts, rollOut, gymClass, rainyDay] },
  { name: 'Marker', levels: [boldStrokes, longDivision, windowSeat] },
  { name: 'Glue', levels: [craftTime, coffeeBreak, marbleRun] },
  {
    name: 'Fine tip',
    levels: [recess, monkeyBars, bunkBeds, swingSet, bellRope, trickShot, garageDoor, teachersApple, timber, jungleGym],
  },
  {
    name: 'Helium',
    levels: [balloonDay, lidOff, partyFavors, fieldTrip, drawbridge, airMail, softLanding, bookFort, storageRoom, cloudNine],
  },
  { name: 'Watercolor', levels: [paintWater, highTide, wishingWell] },
  { name: 'White-out', levels: [secondDraft, looseLeaf, buriedTreasure, pullThePlug] },
  { name: 'Fire', levels: [burningPage, fireDrill, slowFuse] },
  { name: 'Tipping the page', levels: [marbleTray, roadTrip, pinball] },
  { name: 'Everything at once', levels: [fieldDay, finalExam] },
];

export const levels = chapters.flatMap((chapter) => chapter.levels);
