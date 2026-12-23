import { CLOUD, GRASS, STONE } from '../art/palette.js';

const WATER = -1.2;
const SHORE = 10;
const FLOOR = -5.2;
const WALL = { left: 24, right: 24.8, top: 7.5 };
const CLIFF = 40;
const TOP = 5.4;
const SKY = 22;

/**
 * A sailing trip with a wall across the pond, which stops the wind as well as the boat. White-out opens it.
 * The far bank is a cliff, and a rope from its top gets the player off the boat.
 */
export const breakwater = {
  id: 'breakwater',
  name: 'Breakwater',
  hint: ['A good wind for sailing, if only that wall were gone. And how do you get up the cliff?', 'Erase the wall from the water up, higher than your mast. Hang a rope from the top of the cliff to climb up from the boat.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: CLIFF + 6, y: TOP },
  ink: { black: 90, whiteout: 30 },
  par: 46,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 180,
  bounds: { left: -2, right: CLIFF + 11, bottom: FLOOR - 1.3, top: 13 },
  water: [{ x: SHORE - 3, y: WATER, w: CLIFF - SHORE + 3 }],
  winds: [{ x: 4, y: WATER, w: CLIFF - 2, h: 14, vx: 22, gust: 0.2, shelter: 0.9 }],
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -16 },
        { x: CLIFF, y: -16 },
        { x: CLIFF, y: FLOOR },
        { x: SHORE + 7, y: FLOOR },
        { x: SHORE + 3, y: -3.6 },
        { x: SHORE, y: WATER },
        { x: SHORE - 3, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    {
      color: GRASS,
      points: [
        { x: CLIFF, y: -16 },
        { x: CLIFF + 18, y: -16 },
        { x: CLIFF + 18, y: SKY },
        { x: CLIFF + 10, y: SKY },
        { x: CLIFF + 10, y: TOP },
        { x: CLIFF, y: TOP },
      ],
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: WALL.left, y: FLOOR },
        { x: WALL.right, y: FLOOR },
        { x: WALL.right, y: WALL.top },
        { x: WALL.left, y: WALL.top },
      ],
    },
  ],
  clouds: [
    { x: 3, y: 8, scale: 1.3 },
    { x: 14, y: 9.4, scale: 1.5 },
    { x: 32, y: 9, scale: 1.3 },
    { x: 44, y: 10.4, scale: 1.1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
