import { balloonDay } from './balloonDay.js';
import { boldStrokes } from './boldStrokes.js';
import { craftTime } from './craftTime.js';
import { firstStroke } from './firstStroke.js';
import { gymClass } from './gymClass.js';
import { heavyThoughts } from './heavyThoughts.js';
import { paintWater } from './paintWater.js';
import { rainyDay } from './rainyDay.js';
import { recess } from './recess.js';
import { rollOut } from './rollOut.js';
import { secondDraft } from './secondDraft.js';

/**
 * The levels in the order they are played, in chapters for the table of contents. A chapter starts
 * with levels that turn on its new tool, and goes on with ones where that is just one of the tools so far. A level's number
 * comes from its place here, so don't write numbers anywhere else. Its board hangs on its `id`,
 * so levels can be moved around freely.
 */
export const chapters = [
  { name: 'Pencil and pen', levels: [firstStroke, heavyThoughts, rollOut, gymClass, rainyDay] },
  { name: 'Marker', levels: [boldStrokes] },
  { name: 'Glue', levels: [craftTime] },
  { name: 'Fine tip', levels: [recess] },
  { name: 'Helium', levels: [balloonDay] },
  { name: 'Watercolor', levels: [paintWater] },
  { name: 'White-out', levels: [secondDraft] },
];

export const levels = chapters.flatMap((chapter) => chapter.levels);
