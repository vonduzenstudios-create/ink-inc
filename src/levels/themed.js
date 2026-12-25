import { eggHunt } from './easter/index.js';
import { halloweenHorror } from './halloween/index.js';
import { oceanAdventure } from './ocean/index.js';
import { outerSpace } from './space/index.js';
import { thanksgivingFeast } from './thanksgiving/index.js';

/** Chapters with a theme (see src/art/themes/index.js), in the order of the year, so that they lead up to the Christmas ones. */
export const themed = [oceanAdventure, outerSpace, eggHunt, halloweenHorror, thanksgivingFeast].filter(({ levels }) => levels.length);
