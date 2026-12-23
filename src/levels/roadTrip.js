import { CLOUD, GRASS } from '../art/palette.js';

const NEAR = 8;
const FAR = 34;
const ROAD = -1.8;

/** Tipping the page as one of the tools: a drawn car crosses a flat valley of thorns, which slopes only while the page is tipped. */
export const roadTrip = {
  id: 'road-trip',
  name: 'Road Trip',
  hint: ['A flat road full of thorns. You know how to draw a car, and any road can be downhill.', 'Draw two wheels and a line between their middles, get on, and hold E. Hold Q to brake.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 60 },
  par: 24,
  brushes: ['pen', 'marker'],
  time: 100,
  tilt: true,
  bounds: { left: -2, right: FAR + 11, bottom: ROAD - 2, top: 10 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -10 },
        { x: FAR + 18, y: -10 },
        { x: FAR + 18, y: 16 },
        { x: FAR + 10, y: 16 },
        { x: FAR + 10, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: ROAD },
        { x: NEAR, y: ROAD },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 16 },
        { x: -8, y: 16 },
      ],
    },
  ],
  thorns: [{ points: [{ x: NEAR + 0.1, y: ROAD }, { x: FAR - 0.1, y: ROAD }], height: 0.6 }],
  clouds: [
    { x: 4, y: 7, scale: 1.2 },
    { x: 14, y: 7.8, scale: 1.3 },
    { x: 25, y: 6.8, scale: 1.1 },
    { x: 36, y: 7.6, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
