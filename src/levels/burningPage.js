import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';

const WIDE = 20;
const TOP = 46; // where the exit is
const SKY = 56;

/** Something that floats, stuck to the page. */
const shelf = (x, y, w, h = 0.6, color = WOOD) => ({
  color,
  superglue: true,
  points: [{ x, y: y - h }, { x: x + w, y: y - h }, { x: x + w, y }, { x, y }],
});

/**
 * The page burns from the bottom, and the player climbs ahead of the fire. The first shelves are a
 * warm-up. Then there are gaps with nothing to stand on, for platforms held up by glue: one dab
 * gives way soon after someone lands on it, so they have to keep going. In between are a chimney for
 * wall jumps and wide shelves to catch their breath and plan. Dying starts the fire over, but what
 * was drawn higher up is still there.
 */
export const burningPage = {
  id: 'burning-page',
  name: 'Burning Page',
  hint: 'The page is on fire. Climb! Dab some glue in the air and draw a line on it to jump up from.',
  spawn: { x: 3, y: 0.85 },
  exit: { x: 16.5, y: TOP },
  ink: { black: 120, glue: 120 },
  par: 80,
  brushes: ['pen'],
  time: 150,
  bounds: { left: -1.5, right: WIDE + 1.5, bottom: -2, top: SKY - 3 },
  paper: { x: -8, y: -4, w: WIDE + 16, h: SKY + 6, speed: 0.5, wait: 0, chases: 3 },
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
    shelf(9, 2.3, 4),
    shelf(14.5, 4.6, 4),
    shelf(6.5, 6.4, 5.5),
    // Nothing for 9 m, up to a place to rest.
    shelf(4, 15.5, 6.5),
    // A chimney for wall jumps, with a way in from the left.
    shelf(11.5, 28.4, 0.8, 8.8, STONE),
    shelf(15.1, 27.6, 0.8, 10.6, STONE),
    shelf(11.5, 17, 4.4, 0.6, STONE),
    shelf(15.9, 27.6, 4.1, 0.6, STONE),
    // The longest gap, across the page and back.
    shelf(1, 36.5, 5),
    shelf(12, TOP, 8),
  ],
  clouds: [
    { x: 4.5, y: 10.5, scale: 1.1 },
    { x: 15.5, y: 12.5, scale: 1.2 },
    { x: 5, y: 23, scale: 1.3 },
    { x: 15, y: 33, scale: 1.1 },
    { x: 8.5, y: 42, scale: 1.2 },
    { x: 6, y: 49.5, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
