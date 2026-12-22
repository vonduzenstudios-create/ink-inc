import { balloonDay } from './balloonDay.js';
import { boldStrokes } from './boldStrokes.js';
import { bookFort } from './bookFort.js';
import { burningPage } from './burningPage.js';
import { coffeeBreak } from './coffeeBreak.js';
import { craftTime } from './craftTime.js';
import { fieldTrip } from './fieldTrip.js';
import { finalExam } from './finalExam.js';
import { firstStroke } from './firstStroke.js';
import { gymClass } from './gymClass.js';
import { heavyThoughts } from './heavyThoughts.js';
import { highTide } from './highTide.js';
import { longDivision } from './longDivision.js';
import { looseLeaf } from './looseLeaf.js';
import { paintWater } from './paintWater.js';
import { rainyDay } from './rainyDay.js';
import { recess } from './recess.js';
import { rollOut } from './rollOut.js';
import { secondDraft } from './secondDraft.js';
import { swingSet } from './swingSet.js';
import { teachersApple } from './teachersApple.js';
import { windowSeat } from './windowSeat.js';
import { wishingWell } from './wishingWell.js';

/**
 * The levels in the order they are played, in chapters for the table of contents. A chapter starts
 * with levels that turn on its new tool, and goes on with ones where that is just one of the tools so far. A level's number
 * comes from its place here, so don't write numbers anywhere else. Its board hangs on its `id`,
 * so levels can be moved around freely.
 */
export const chapters = [
  { name: 'Pencil and pen', levels: [firstStroke, heavyThoughts, rollOut, gymClass, rainyDay] },
  { name: 'Marker', levels: [boldStrokes, longDivision, windowSeat] },
  { name: 'Glue', levels: [craftTime, coffeeBreak] },
  { name: 'Fine tip', levels: [recess, swingSet, teachersApple] },
  { name: 'Helium', levels: [balloonDay, fieldTrip, bookFort] },
  { name: 'Watercolor', levels: [paintWater, highTide, wishingWell] },
  { name: 'White-out', levels: [secondDraft, looseLeaf] },
  { name: 'Fire', levels: [burningPage] },
  { name: 'Everything at once', levels: [finalExam] },
];

export const levels = chapters.flatMap((chapter) => chapter.levels);
