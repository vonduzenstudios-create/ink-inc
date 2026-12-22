import { firstStroke } from './firstStroke.js';
import { gymClass } from './gymClass.js';
import { heavyThoughts } from './heavyThoughts.js';
import { rainyDay } from './rainyDay.js';
import { rollOut } from './rollOut.js';

/**
 * The levels in the order they are played, in chapters for the table of contents. A level's number
 * comes from its place here, so don't write numbers anywhere else. Its board hangs on its `id`,
 * so levels can be moved around freely.
 */
export const chapters = [
  { name: 'Pencil and pen', levels: [firstStroke, heavyThoughts, rollOut, gymClass, rainyDay] },
];

export const levels = chapters.flatMap((chapter) => chapter.levels);
