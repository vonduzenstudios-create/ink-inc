import { CLOUD, GRASS, STEEL } from '../art/palette.js';

const NEAR = 8;
const POLE = { x: 15.3, w: 1, top: 3 };
const FAR = 23.6;
const FLOOR = -7;

/** A steel pole in the middle of a wide gap. Shelves that stick to it with magnet ink are places to land on. */
export const steelIsland = {
  id: 'steel-island',
  name: 'Halfway There',
  hint: ['Each half of the gap is just too far to jump. Something could stick out from that steel pole.', 'Draw a big magnet 7 against the near side of the pole, so that its top is a shelf to land on. Then do the same on the other side, the other way round.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 15, magnet: 36, glue: 12 },
  par: 21,
  brushes: ['fineTip', 'pen'],
  time: 90,
  bounds: { left: -2, right: FAR + 11, bottom: FLOOR - 1, top: 11 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -14 },
        { x: FAR + 18, y: -14 },
        { x: FAR + 18, y: 17 },
        { x: FAR + 10, y: 17 },
        { x: FAR + 10, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 17 },
        { x: -8, y: 17 },
      ],
    },
    {
      color: STEEL,
      steel: true,
      points: [
        { x: POLE.x, y: FLOOR - 0.5 },
        { x: POLE.x + POLE.w, y: FLOOR - 0.5 },
        { x: POLE.x + POLE.w, y: POLE.top },
        { x: POLE.x, y: POLE.top },
      ],
    },
  ],
  thorns: [
    { points: [{ x: NEAR + 0.1, y: FLOOR }, { x: POLE.x - 0.1, y: FLOOR }], height: 1 },
    { points: [{ x: POLE.x + POLE.w + 0.1, y: FLOOR }, { x: FAR - 0.1, y: FLOOR }], height: 1 },
  ],
  clouds: [
    { x: 3, y: 7, scale: 1.2 },
    { x: 12, y: 8.4, scale: 1.1 },
    { x: 22, y: 7.6, scale: 1.3 },
    { x: 32, y: 7, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
