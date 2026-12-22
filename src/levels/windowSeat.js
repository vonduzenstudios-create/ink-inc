import { CLOUD, GRASS, STONE } from '../art/palette.js';

const WATER = -8;
const SHORE = 11.5; // where the ledge in the cave ends and the water begins
const FAR = 40; // the edge of the far bank
const BANK = WATER + 0.8;
const WINDOW = 18; // where the wind leaves the hall
const HALL = 4.5;

const block = (left, bottom, right, top) => [
  { x: left, y: bottom },
  { x: right, y: bottom },
  { x: right, y: top },
  { x: left, y: top },
];

/**
 * Wind blows through a hall, in at one barred window and out of another. The way on is a cave under it, where the air
 * hardly moves, over water that flows back toward the start. Close the window, such as with a line in
 * front of the bars, and the wind has to go down through the cave instead, and takes a boat along.
 * A low stone over the water is there because running inside a loop would beat the current without any
 * wind. It has room above it, or the wind couldn't get past. The far bank is steep for the same reason.
 */
export const windowSeat = {
  id: 'window-seat',
  name: 'Window Seat',
  hint: 'There is plenty of wind. It is just in the wrong place.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 6, y: BANK },
  ink: { black: 26 },
  brushes: ['pen', 'marker'],
  time: 180,
  bounds: { left: -2, right: FAR + 12, bottom: -13, top: 7 },
  water: [{ x: SHORE - 1.5, y: WATER, w: FAR - SHORE + 1.5, current: -1.2 }],
  winds: [
    { x: -4, y: 0, w: 36, h: HALL, vx: 60, gust: 0.1 },
    { x: FAR + 9, y: -10, w: 0.5, h: 0.5 }, // still air, so that the wind is worked out as far as here
  ],
  solids: [
    {
      color: GRASS,
      points: [
        { x: -14, y: -18 },
        { x: FAR + 18, y: -18 },
        { x: FAR + 18, y: 14 },
        { x: FAR + 11, y: 14 },
        { x: FAR + 11, y: BANK },
        { x: FAR, y: BANK },
        { x: FAR - 0.5, y: -11.5 },
        { x: SHORE + 0.5, y: -11.5 },
        { x: SHORE, y: -7.4 },
        { x: 7, y: -7.4 },
        { x: 7, y: 0 },
        { x: -8, y: 0 },
        { x: -8, y: HALL },
        { x: WINDOW, y: HALL },
        { x: WINDOW, y: 3.4 },
        { x: WINDOW + 10, y: 3.4 },
        { x: WINDOW + 10, y: 14 },
        { x: -14, y: 14 },
      ],
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: SHORE + 0.5, y: -3 },
        { x: FAR - 4, y: -3 },
        { x: FAR - 4, y: 0.6 },
        { x: WINDOW, y: 0.6 },
        { x: WINDOW, y: 0 },
        { x: SHORE + 0.5, y: 0 },
      ],
    },
    // The bars at both ends of the hall, too close together to climb through.
    ...[0.75, 1.85, 2.95].map((y) => ({ color: STONE, superglue: true, points: block(-1.8, y, -1, y + 0.35) })),
    ...[1.3, 2.35].map((y) => ({ color: STONE, superglue: true, points: block(WINDOW, y, WINDOW + 0.8, y + 0.35) })),
    { color: STONE, superglue: true, points: block(26, WATER + 1.55, 27.4, WATER + 2.9) },
  ],
  clouds: [
    { x: 33, y: 4.4, scale: 1.2 },
    { x: 43.5, y: 1.2, scale: 1.4 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
