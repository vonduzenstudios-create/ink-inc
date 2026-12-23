import { CLOUD, GRASS, STONE } from '../art/palette.js';

const TUNNEL = { left: 9, right: 18, y: 2.1 };
const LEDGE = 24;
const HIGH = 2.6;

/** Fire as one of the tools' problems: it fills a low tunnel, and then the top of a ledge. Paint water puts it out. */
export const fireDrill = {
  id: 'fire-drill',
  name: 'Fire Drill',
  hint: ['The tunnel is too low to jump over the flames. What puts out a fire?', 'Paint water right above the flames until they are gone. Then do the same on the ledge.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: LEDGE + 10, y: HIGH },
  ink: { black: 24, watercolor: 24 },
  par: 16,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: LEDGE + 15, bottom: -2, top: 11 },
  fires: [11.6, 13.4, 15.2].map((x) => ({ x, y: 0, w: 1.8 })).concat([3, 5, 7].map((x) => ({ x: LEDGE + x, y: HIGH, w: 2 }))),
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -9 },
        { x: LEDGE + 22, y: -9 },
        { x: LEDGE + 22, y: 17 },
        { x: LEDGE + 14, y: 17 },
        { x: LEDGE + 14, y: HIGH },
        { x: LEDGE, y: HIGH },
        { x: LEDGE, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 17 },
        { x: -8, y: 17 },
      ],
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: TUNNEL.left, y: TUNNEL.y },
        { x: TUNNEL.right, y: TUNNEL.y },
        { x: TUNNEL.right, y: 17 },
        { x: TUNNEL.left, y: 17 },
      ],
    },
  ],
  clouds: [
    { x: 3, y: 7.5, scale: 1.2 },
    { x: 22.5, y: 8.2, scale: 1.1 },
    { x: 33, y: 8.6, scale: 1.3 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
