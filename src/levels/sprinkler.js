import { CLOUD, GRASS, STONE } from '../art/palette.js';

const START = 2; // high enough to stay dry
const HILL = { left: 9, right: 22, top: 6.2 };
const TUNNEL = 2.4; // its ceiling
const POND = { left: 11, right: 20, bottom: 3.5, water: 5.1 };
const PIT = { left: 23, right: 33, bottom: -4 };
const SKY = 18;

/**
 * A tunnel full of fire, with a pond right on top of it. A hole in the bottom of the pond puts the
 * fires out, and the water runs on into the pit behind the hill, which still has to be crossed.
 */
export const sprinkler = {
  id: 'sprinkler',
  name: 'Sprinkler',
  hint: ['The tunnel is on fire, and there is a pond right above it.', 'Erase a hole in the bottom of the pond, all the way through to the tunnel. Then bridge the pit with the marker.'],
  spawn: { x: 1.5, y: START + 0.85 },
  exit: { x: PIT.right + 6, y: 0 },
  ink: { black: 84, whiteout: 18 },
  par: 36,
  brushes: ['pen', 'marker'],
  time: 100,
  bounds: { left: -2, right: PIT.right + 11, bottom: PIT.bottom - 1, top: 11 },
  fires: [12.5, 14.5, 16.5, 18.5].map((x) => ({ x, y: 0, w: 2 })),
  water: [{ x: POND.left, y: POND.water, w: POND.right - POND.left }],
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: PIT.right + 18, y: -12 },
        { x: PIT.right + 18, y: SKY },
        { x: PIT.right + 10, y: SKY },
        { x: PIT.right + 10, y: 0 },
        { x: PIT.right, y: 0 },
        { x: PIT.right, y: PIT.bottom },
        { x: PIT.left, y: PIT.bottom },
        { x: PIT.left, y: -0.8 },
        { x: 20, y: 0 },
        { x: 10, y: 0 },
        { x: 5.5, y: START },
        { x: -1, y: START },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: HILL.left, y: TUNNEL },
        { x: HILL.right, y: TUNNEL },
        { x: HILL.right, y: HILL.top },
        { x: POND.right, y: HILL.top },
        { x: POND.right, y: POND.bottom },
        { x: POND.left, y: POND.bottom },
        { x: POND.left, y: SKY },
        { x: HILL.left, y: SKY },
      ],
    },
  ],
  thorns: [{ points: [{ x: PIT.left + 0.1, y: PIT.bottom }, { x: PIT.right - 0.1, y: PIT.bottom }], height: 1 }],
  clouds: [
    { x: 3.5, y: 8, scale: 1.2 },
    { x: 17, y: 8.8, scale: 1.3 },
    { x: 28, y: 7.4, scale: 1.2 },
    { x: 38, y: 8.2, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
