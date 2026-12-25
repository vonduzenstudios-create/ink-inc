import { baubleRun } from './baubleRun.js';
import { candlelight } from './candlelight.js';
import { candyCaneLift } from './candyCaneLift.js';
import { gingerbreadHouse } from './gingerbreadHouse.js';
import { hangInThere } from './hangInThere.js';
import { paperChase } from './paperChase.js';
import { starOnTop } from './starOnTop.js';
import { stockingStuffer } from './stockingStuffer.js';
import { thirstyTree } from './thirstyTree.js';
import { trimTheTree } from './trimTree.js';

/** A holiday chapter: a very small doodle in a living room with a very big Christmas tree. */
export const trimmings = {
  name: 'Trim the tree',
  note: 'A very big tree for somebody very small',
  mixed: true,
  levels: [thirstyTree, baubleRun, candyCaneLift, gingerbreadHouse, hangInThere, candlelight, stockingStuffer, starOnTop, paperChase, trimTheTree],
};
