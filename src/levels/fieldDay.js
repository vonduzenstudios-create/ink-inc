import { CLOUD, GRASS, STEEL, STONE } from '../art/palette.js';

const TUNNEL = { left: 8, right: 15, y: 2.1 };
const PIT = { left: 24, right: 37, floor: -7 };
const RULER = { left: 20.5, right: 40.5, y: 4.4, h: 1.1 };
const CLIFF = 50;
const TOP = 10;
const SKY = 28;

/** An obstacle course for the whole pencil case: a tunnel on fire, a gap under a steel ruler, and a high cliff. */
export const fieldDay = {
  id: 'field-day',
  name: 'Field Day',
  hint: ['An obstacle course! Bring the whole pencil case.', 'Water for the fire, a magnet circle to roll under the ruler, white-out to get out of it, and a balloon or a ramp for the cliff.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: CLIFF + 6, y: TOP },
  ink: { black: 60, glue: 45, helium: 36, watercolor: 18, magnet: 40, whiteout: 12 },
  par: 80,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 240,
  bounds: { left: -2, right: CLIFF + 11, bottom: PIT.floor - 1, top: 21 },
  fires: [10.6, 12.4].map((x) => ({ x, y: 0, w: 1.8 })),
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -14 },
        { x: CLIFF, y: -14 },
        { x: CLIFF, y: 0 },
        { x: PIT.right, y: 0 },
        { x: PIT.right, y: PIT.floor },
        { x: PIT.left, y: PIT.floor },
        { x: PIT.left, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    {
      color: STONE,
      points: [
        { x: CLIFF, y: -14 },
        { x: CLIFF + 18, y: -14 },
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
        { x: TUNNEL.left, y: TUNNEL.y },
        { x: TUNNEL.right, y: TUNNEL.y },
        { x: TUNNEL.right, y: SKY },
        { x: TUNNEL.left, y: SKY },
      ],
    },
    {
      color: STEEL,
      steel: true,
      superglue: true,
      points: [
        { x: RULER.left, y: RULER.y },
        { x: RULER.right, y: RULER.y },
        { x: RULER.right, y: RULER.y + RULER.h },
        { x: RULER.left, y: RULER.y + RULER.h },
      ],
    },
  ],
  thorns: [{ points: [{ x: PIT.left + 0.1, y: PIT.floor }, { x: PIT.right - 0.1, y: PIT.floor }], height: 1 }],
  clouds: [
    { x: 3, y: 8, scale: 1.2 },
    { x: 20, y: 9, scale: 1.1 },
    { x: 31, y: 8, scale: 1.3 },
    { x: 44, y: 11, scale: 1.2 },
    { x: 55, y: 15, scale: 1.2 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
