import { CLOUD, GRASS, STONE } from '../art/palette.js';

const CLIFF = 14;
const CEILING = { y: 12.6, thick: 0.9 };
const TOP = CEILING.y + CEILING.thick; // the ceiling is as high as the cliff, so it can be walked on
const SKY = 34;

/** A balloon ride with a ceiling in the way. White-out makes a hole in it, wide enough for the balloon. */
export const skylight = {
  id: 'skylight',
  name: 'Skylight',
  hint: ['The door is upstairs, and this room has no stairs. It could use a skylight, too.', 'Erase a wide hole in the purple ceiling. Then draw a big balloon with something to stand on, and ride up through the hole.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: CLIFF + 6, y: TOP },
  ink: { black: 60, helium: 36, whiteout: 24 },
  par: 48,
  brushes: ['fineTip', 'pen'],
  time: 120,
  bounds: { left: -2, right: CLIFF + 11, bottom: -1, top: TOP + 13 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -9 },
        { x: CLIFF + 18, y: -9 },
        { x: CLIFF + 18, y: SKY },
        { x: CLIFF + 10, y: SKY },
        { x: CLIFF + 10, y: TOP },
        { x: CLIFF, y: TOP },
        { x: CLIFF, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: -1, y: CEILING.y },
        { x: CLIFF, y: CEILING.y },
        { x: CLIFF, y: TOP },
        { x: -1, y: TOP },
      ],
    },
  ],
  clouds: [
    { x: 3, y: TOP + 5, scale: 1.2 },
    { x: 12, y: TOP + 8, scale: 1.4 },
    { x: 21, y: TOP + 5.5, scale: 1.1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
