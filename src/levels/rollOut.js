import { CLOUD, GRASS } from '../art/palette.js';

/** The hill starts gently, so there is time to hop on, and has no corners to jolt a car. */
const hill = [
  { x: 10, y: 0 },
  { x: 12, y: -0.1 },
  { x: 14, y: -0.4 },
  { x: 16, y: -0.85 },
  { x: 18, y: -1.6 },
  { x: 20, y: -2.6 },
  { x: 22, y: -3.75 },
  { x: 24, y: -4.9 },
  { x: 26, y: -5.9 },
  { x: 28, y: -6.65 },
  { x: 30, y: -7.15 },
  { x: 32, y: -7.45 },
  { x: 34, y: -7.65 },
];
const FOOT = hill.at(-1); // where the hill runs out into the valley
const END = { x: FOOT.x + 47, y: FOOT.y - 4 }; // the far side of the thorns
const EXIT = { x: END.x + 8, y: END.y + 2 };
const thorny = [...hill.slice(-5), END];

/**
 * Level 3. Thorns cover the whole valley, and they are taller than a plank lying on the
 * ground. A car rolls down the hill and carries the player across. The valley slopes down a
 * little, so wheels drawn by hand get there too. Round wheels are about twice as fast as long
 * ovals by the end. Thorns poke through the line of a plain loop, but walking inside one can work
 * if a second, smaller loop in it holds the player above the tips.
 */
export const rollOut = {
  id: 'roll-out',
  name: 'Roll Out',
  hint: 'Draw two round wheels, then a line through the middle of both to join them. Give the car a gentle push and hop on before the hill.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: EXIT.x + 6, y: EXIT.y },
  ink: { black: 84 },
  par: 28,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: EXIT.x + 11, bottom: END.y - 2.5, top: 9 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -24 },
        { x: EXIT.x + 18, y: -24 },
        { x: EXIT.x + 18, y: 14 },
        { x: EXIT.x + 10, y: 14 },
        { x: EXIT.x + 10, y: EXIT.y },
        EXIT,
        END,
        ...[...hill].reverse(),
        { x: -1, y: 0 },
        { x: -1, y: 14 },
        { x: -8, y: 14 },
      ],
    },
  ],
  thorns: [{ points: thorny, height: 0.6 }],
  clouds: [5, 20, 34, 48, 62, 76, 90].map((x, i) => ({
    x,
    y: [6.2, 4.4, 1.2, 0.8, -1.4, -0.6, -1.8][i],
    scale: [1.1, 1.3, 1, 1.4, 1.1, 1.3, 1][i],
    color: CLOUD,
  })),
};
