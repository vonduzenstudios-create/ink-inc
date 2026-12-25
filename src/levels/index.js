import { airDrop } from './airDrop.js';
import { airMail } from './airMail.js';
import { antFarm } from './antFarm.js';
import { appleCart } from './appleCart.js';
import { applePicking } from './applePicking.js';
import { atticAndCellar } from './atticAndCellar.js';
import { backstop } from './backstop.js';
import { bakedApple } from './bakedApple.js';
import { balancingAct } from './balancingAct.js';
import { balloonDay } from './balloonDay.js';
import { bathTime } from './bathTime.js';
import { bellRope } from './bellRope.js';
import { bigNight } from './bigNight.js';
import { bigSplash } from './bigSplash.js';
import { bobbing } from './bobbing.js';
import { boldStrokes } from './boldStrokes.js';
import { bookFort } from './bookFort.js';
import { bottomsUp } from './bottomsUp.js';
import { breakwater } from './breakwater.js';
import { bridgeToBurn } from './bridgeToBurn.js';
import { bunkBeds } from './bunkBeds.js';
import { buriedTreasure } from './buriedTreasure.js';
import { burningPage } from './burningPage.js';
import { cannonball } from './cannonball.js';
import { cargoHold } from './cargoHold.js';
import { cleanSweep } from './cleanSweep.js';
import { cliffhanger } from './cliffhanger.js';
import { cloudNine } from './cloudNine.js';
import { countdown } from './countdown.js';
import { craftTime } from './craftTime.js';
import { crawlSpace } from './crawlSpace.js';
import { deadWeight } from './deadWeight.js';
import { demolitionDay } from './demolitionDay.js';
import { divingBoard } from './divingBoard.js';
import { dominoEffect } from './dominoEffect.js';
import { downhill } from './downhill.js';
import { drawbridge } from './drawbridge.js';
import { escapeHatch } from './escapeHatch.js';
import { extraCredit } from './extraCredit.js';
import { fallInLine } from './fallInLine.js';
import { fieldDay } from './fieldDay.js';
import { fieldTrip } from './fieldTrip.js';
import { finalExam } from './finalExam.js';
import { fireDoor } from './fireDoor.js';
import { fireDrill } from './fireDrill.js';
import { fireworks } from './fireworks.js';
import { firstStroke } from './firstStroke.js';
import { fuseBox } from './fuseBox.js';
import { garageDoor } from './garageDoor.js';
import { goingDown } from './goingDown.js';
import { grandFinale } from './grandFinale.js';
import { groceryRun } from './groceryRun.js';
import { gumballMachine } from './gumballMachine.js';
import { gymClass } from './gymClass.js';
import { heavyThoughts } from './heavyThoughts.js';
import { highTide } from './highTide.js';
import { hotFeet } from './hotFeet.js';
import { houseWarming } from './houseWarming.js';
import { jungleGym } from './jungleGym.js';
import { kindling } from './kindling.js';
import { leakyWell } from './leakyWell.js';
import { leaningTower } from './leaningTower.js';
import { lidOff } from './lidOff.js';
import { lighthouse } from './lighthouse.js';
import { longShot } from './longShot.js';
import { looseLeaf } from './looseLeaf.js';
import { lostProperty } from './lostProperty.js';
import { lowTide } from './lowTide.js';
import { lunchBreak } from './lunchBreak.js';
import { lunchForTwo } from './lunchForTwo.js';
import { marbleRun } from './marbleRun.js';
import { marbleTray } from './marbleTray.js';
import { missingKey } from './missingKey.js';
import { movingDay } from './movingDay.js';
import { outOfInk } from './outOfInk.js';
import { paintWater } from './paintWater.js';
import { pinball } from './pinball.js';
import { plinko } from './plinko.js';
import { pop } from './pop.js';
import { pullThePlug } from './pullThePlug.js';
import { rainCheck } from './rainCheck.js';
import { rainyDay } from './rainyDay.js';
import { recess } from './recess.js';
import { roadTrip } from './roadTrip.js';
import { roadWorks } from './roadWorks.js';
import { rollingStone } from './rollingStone.js';
import { rollOut } from './rollOut.js';
import { rooftops } from './rooftops/index.js';
import { roundTheCorner } from './roundTheCorner.js';
import { secondDraft } from './secondDraft.js';
import { shelfLife } from './shelfLife.js';
import { skyIslands } from './skyIslands.js';
import { skylight } from './skylight.js';
import { slowFuse } from './slowFuse.js';
import { snowDay } from './snowDay.js';
import { snowyDays } from './snowyDays.js';
import { softLanding } from './softLanding.js';
import { springboard } from './springboard.js';
import { springCleaning } from './springCleaning.js';
import { sprinkler } from './sprinkler.js';
import { stepUp } from './stepUp.js';
import { storageRoom } from './storageRoom.js';
import { strike } from './strike.js';
import { swingSet } from './swingSet.js';
import { swingShift } from './swingShift.js';
import { teachersApple } from './teachersApple.js';
import { timber } from './timber.js';
import { tippingPoint } from './tippingPoint.js';
import { topShelf } from './topShelf.js';
import { treehouse } from './treehouse.js';
import { trickShot } from './trickShot.js';
import { themed } from './themed.js';
import { trimmings } from './trimmings.js';
import { twoKeys } from './twoKeys.js';
import { upstairsDownstairs } from './upstairsDownstairs.js';
import { washDay } from './washDay.js';
import { waterWorks } from './waterWorks.js';
import { weighStation } from './weighStation.js';
import { windowSeat } from './windowSeat.js';
import { wishingWell } from './wishingWell.js';
import { wreckingCrew } from './wreckingCrew.js';
import { workshop } from './workshop/index.js';

/**
 * The levels in the order they are played, in chapters for the table of contents. A chapter starts
 * with levels that turn on its new tool, and goes on with ones where that is just one of the tools so far. The
 * last one mixes everything, and extra credit comes after it (extraCredit.js). A level’s number
 * comes from its place here, so don't write numbers anywhere else. Its board hangs on its `id`,
 * so levels can be moved around freely.
 */
export const chapters = [
  {
    name: 'Pencil and pen',
    levels: [firstStroke, stepUp, heavyThoughts, lunchBreak, missingKey, rollOut, balancingAct, deadWeight, gymClass, dominoEffect, twoKeys, rainyDay, rollingStone],
  },
  {
    name: 'Marker',
    levels: [boldStrokes, downhill, upstairsDownstairs, movingDay, longShot, windowSeat, demolitionDay, divingBoard, weighStation, strike, groceryRun],
  },
  {
    name: 'Glue',
    levels: [craftTime, shelfLife, roundTheCorner, lighthouse, backstop, marbleRun, cannonball, lunchForTwo, cliffhanger, applePicking, topShelf],
  },
  {
    name: 'Fine tip',
    levels: [recess, bunkBeds, swingSet, bellRope, trickShot, garageDoor, gumballMachine, teachersApple, timber, treehouse, jungleGym, lostProperty],
  },
  {
    name: 'Helium',
    levels: [balloonDay, lidOff, fieldTrip, drawbridge, airMail, softLanding, pop, skyIslands, bookFort, storageRoom, cloudNine, atticAndCellar],
  },
  {
    name: 'Watercolor',
    levels: [paintWater, washDay, bobbing, highTide, tippingPoint, leakyWell, lowTide, bigSplash, wishingWell, rainCheck, waterWorks],
  },
  {
    name: 'White-out',
    levels: [secondDraft, looseLeaf, leaningTower, snowDay, fallInLine, buriedTreasure, crawlSpace, springboard, pullThePlug, bathTime, escapeHatch],
  },
  { name: 'Fire', levels: [kindling, slowFuse, fireworks, bakedApple, fireDrill, goingDown, bridgeToBurn, springCleaning, countdown, houseWarming, burningPage] },
  { name: 'Tipping the page', levels: [marbleTray, cleanSweep, wreckingCrew, roadTrip, plinko, swingShift, bottomsUp, pinball, airDrop, cargoHold] },
  {
    name: 'Everything at once',
    mixed: true,
    levels: [fieldDay, skylight, sprinkler, outOfInk, breakwater, appleCart, roadWorks, fireDoor, hotFeet, fuseBox, antFarm, finalExam, grandFinale],
  },
  ...extraCredit,
  ...themed,
  trimmings,
  workshop,
  snowyDays,
  rooftops,
  bigNight,
];

export const levels = chapters.flatMap((chapter) => chapter.levels);
