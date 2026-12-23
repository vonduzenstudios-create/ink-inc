import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';

const WIDE = 14;
const TOP = 23.8;
const SKY = 37;

/** Something that floats, stuck to the page. */
const shelf = (x, y, w, h = 0.6, color = WOOD) => ({
  color,
  superglue: true,
  points: [{ x, y: y - h }, { x: x + w, y: y - h }, { x: x + w, y }, { x, y }],
});

/**
 * The page burns from the bottom again, and now the shelves are too far apart to jump. A trampoline
 * from the edge of a shelf to the wall, or to a dab of glue, throws the player up to the next one.
 */
export const hotFeet = {
  id: 'hot-feet',
  name: 'Hot Feet',
  hint: ['The page burns again, and the shelves are too far apart to jump. Bounce!', 'Draw a tight line with the fine tip from the edge of the shelf to the wall or some glue. Land on it and hold Jump, then steer to the next shelf.'],
  spawn: { x: 2, y: 0.85 },
  exit: { x: 3, y: TOP },
  ink: { black: 48, glue: 45, watercolor: 18 },
  par: 50,
  brushes: ['fineTip', 'pen'],
  time: 110,
  bounds: { left: -1.5, right: WIDE + 1.5, bottom: -2, top: SKY - 5 },
  paper: { x: -8, y: -4, w: WIDE + 16, h: SKY + 6, speed: 0.4, wait: 4, chases: 2 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -6 },
        { x: WIDE + 8, y: -6 },
        { x: WIDE + 8, y: SKY },
        { x: WIDE, y: SKY },
        { x: WIDE, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    shelf(0, 4.6, 6),
    shelf(0, 9.4, 6),
    shelf(9.6, 14.2, WIDE - 9.6, 0.6, STONE),
    shelf(0, 19, 5.6),
    shelf(0, TOP, 6, 0.6, STONE),
  ],
  clouds: [
    { x: 10.5, y: 7.5, scale: 1.1 },
    { x: 3.5, y: 14.6, scale: 1.2 },
    { x: 10.5, y: 19.6, scale: 1.1 },
    { x: 9.5, y: 27.5, scale: 1.2 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
