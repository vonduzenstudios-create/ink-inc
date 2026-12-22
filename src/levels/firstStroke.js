import { CLOUD, GRASS, STONE } from '../art/palette.js';

const FLOOR = -5.5;

/**
 * Level 1. The chasm is too wide to jump, but a pillar stands partway across. The first
 * gap is an easy jump, and one line holds over it. The second is wider than the longest wall jump, so
 * it takes a plank, and teaches that long ones need more than one line: a single one sags and gives
 * way, and drawn twice it holds. There is ink for a failed try and the doubled plank after it.
 */
export const firstStroke = {
  id: 'first-stroke',
  name: 'First Stroke',
  hint: 'Hold the mouse button to draw. Lines are solid and fall when you let go. Long lines sag, so draw over them to make them stronger. Use little ink and be quick for a better grade.',
  spawn: { x: 2, y: 0.85 },
  exit: { x: 30, y: 0 },
  ink: { black: 90 },
  par: 30,
  brushes: ['pen'],
  time: 45,
  bounds: { left: -2, right: 35, bottom: -6.5, top: 11 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: 42, y: -12 },
        { x: 42, y: 16 },
        { x: 34, y: 16 },
        { x: 34, y: 0 },
        { x: 24.3, y: 0 },
        { x: 24.3, y: FLOOR },
        { x: 9.5, y: FLOOR },
        { x: 9.5, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 16 },
        { x: -8, y: 16 },
      ],
    },
    {
      color: STONE,
      points: [
        { x: 14.7, y: FLOOR },
        { x: 16.9, y: FLOOR },
        { x: 16.9, y: 0 },
        { x: 14.7, y: 0 },
      ],
    },
  ],
  thorns: [
    { points: [{ x: 9.6, y: FLOOR }, { x: 14.6, y: FLOOR }], height: 1 },
    { points: [{ x: 17, y: FLOOR }, { x: 24.2, y: FLOOR }], height: 1 },
  ],
  clouds: [
    { x: 4.5, y: 6.2, scale: 1.2 },
    { x: 13, y: 7.8, scale: 1 },
    { x: 21, y: 6, scale: 1.4 },
    { x: 29, y: 8, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
